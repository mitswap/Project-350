import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { ModelError, type Failure } from "@/lib/ai/errors";
import type { Model } from "@/lib/ai/models";
import { runTask } from "@/lib/ai/run";
import { STRUCTURE_PAPER, TRANSCRIBE } from "@/lib/ai/tasks";
import { onboard, signIn, testUsers, type TestUser } from "../support/users";

const users = testUsers();
let user: TestUser;
let other: TestUser;

beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  [user, other] = await Promise.all([users.create(), users.create()]);
  await Promise.all(
    [user, other].map(async (one) => onboard(await signIn(one), "student")),
  );
}, 60_000);
afterAll(() => users.cleanUp(), 60_000);

const GOOD = {
  examName: null,
  year: null,
  questions: [{ number: "1", text: "Q", type: null, marks: null }],
};
const EMPTY = { ...GOOD, questions: [] };

/** Answers in order: a failure, or data. The last one repeats. */
function fake(...answers: (Failure | object)[]) {
  let next = 0;
  const call = vi.fn<Model["call"]>(async () => {
    const answer = answers[Math.min(next++, answers.length - 1)];
    if (typeof answer === "string") throw new ModelError(answer, "test");
    return { data: answer, inputTokens: 5, outputTokens: 7 };
  });
  return { name: `test-${randomUUID()}`, dailyLimit: 100, call };
}
type Fake = ReturnType<typeof fake>;

const run = (
  main: Fake,
  fallback: Fake,
  userId = user.id,
  deadlineIn = 60_000,
) =>
  runTask(
    STRUCTURE_PAPER,
    { text: "same text" },
    {
      admin: users.admin,
      userId,
      models: { text: [main, fallback], pictures: [] },
      deadline: Date.now() + deadlineIn,
    },
  );
const usageOf = async ({ name }: Fake) =>
  (
    await users.admin
      .from("ai_usage")
      .select()
      .eq("model", name)
      .order("created_at")
  ).data?.map(({ status, input_tokens }) => [status, input_tokens]);

it("answers from the cache, but never from another user's", async () => {
  const [main, fallback] = [fake(GOOD), fake(GOOD)];
  expect(await run(main, fallback)).toEqual(GOOD);
  expect(await run(main, fallback)).toEqual(GOOD);
  expect(main.call).toHaveBeenCalledTimes(1);
  await run(main, fallback, other.id);
  expect(main.call).toHaveBeenCalledTimes(2);
  expect(await usageOf(main)).toEqual([
    ["success", 5],
    ["cached", 0],
    ["success", 5],
  ]);
});

it("does not remember an empty answer, so a retry asks again", async () => {
  const [main, fallback] = [fake(EMPTY, GOOD), fake(GOOD)];
  expect(await run(main, fallback)).toEqual(EMPTY);
  expect(await run(main, fallback)).toEqual(GOOD);
});

it("does not remember an answer that its caller cannot use", async () => {
  const bad = { ...GOOD, examName: "bad" };
  const [main, fallback] = [fake(bad), fake(bad, GOOD)];
  const ask = () =>
    runTask(
      STRUCTURE_PAPER,
      { text: "usable?" },
      {
        admin: users.admin,
        // Each user has a daily limit, and the tests below need theirs.
        userId: other.id,
        models: { text: [main, fallback], pictures: [] },
        deadline: Date.now() + 60_000,
      },
      ({ examName }) => examName !== "bad",
    );
  await expect(ask()).rejects.toThrow("ai_invalid");
  expect(await ask()).toEqual(GOOD);
});

it.concurrent("retries once, then uses the backup model", async () => {
  const flaky = fake("retryable", GOOD);
  const unused = fake(GOOD);
  expect(await run(flaky, unused)).toEqual(GOOD);
  expect(unused.call).not.toHaveBeenCalled();

  const [down, backup] = [fake("retryable"), fake(GOOD)];
  expect(await run(down, backup)).toEqual(GOOD);
  expect(down.call).toHaveBeenCalledTimes(2);
});

it.concurrent("stops asking a model whose daily limit is used up", async () => {
  const [main, backup] = [fake("daily_quota"), fake("daily_quota")];
  await expect(run(main, backup)).rejects.toThrow("ai_app_quota");
  await expect(run(main, backup)).rejects.toThrow("ai_app_quota");
  expect(main.call).toHaveBeenCalledTimes(1);
  expect(await usageOf(main)).toEqual([["quota_exceeded", 0]]);
});

it.concurrent(
  "reports answers in the wrong form, and models that are down",
  async () => {
    const wrong = { questions: "<script>" };
    await expect(run(fake(wrong), fake(wrong))).rejects.toThrow("ai_invalid");
    await expect(run(fake("retryable"), fake("refused"))).rejects.toThrow(
      "ai_busy",
    );
  },
);

it("never sends a file to a model that cannot read files", async () => {
  const [main, backup] = [fake("retryable"), fake({ text: "x" })];
  const file = { bytes: new Uint8Array([1]), mediaType: "image/png" };
  const result = runTask(
    TRANSCRIBE,
    { file },
    {
      admin: users.admin,
      userId: user.id,
      models: { text: [backup], pictures: [main] },
      deadline: Date.now() + 60_000,
    },
  );
  await expect(result).rejects.toThrow("ai_busy");
  expect(backup.call).not.toHaveBeenCalled();
});

it("does not start a request that the server could not finish", async () => {
  const main = fake(GOOD);
  await expect(run(main, main, user.id, 1_000)).rejects.toThrow("ai_busy");
  expect(main.call).not.toHaveBeenCalled();
});

it("holds both limits when many requests arrive together", async () => {
  const claim = (
    p_user: string,
    p_model: string,
    feature: string,
    limits: [number, number],
  ) =>
    users.admin.rpc("claim_ai_call", {
      p_user,
      p_model,
      p_feature: feature,
      p_user_limit: limits[0],
      p_model_limit: limits[1],
    });
  const refusals = async (calls: ReturnType<typeof claim>[]) =>
    (await Promise.all(calls))
      .map(({ data, error }) =>
        // A request that failed was not allowed.
        error ? `error: ${error.message}` : (data.refusal ?? "allowed"),
      )
      .sort();

  const model = `test-${randomUUID()}`;
  const eight = Array.from({ length: 8 });
  expect(
    await refusals(eight.map(() => claim(user.id, model, "limit-a", [3, 99]))),
  ).toEqual([...Array(3).fill("allowed"), ...Array(5).fill("user_quota")]);
  // The other user still has a share, until the model itself has no more.
  expect(
    await refusals(eight.map(() => claim(other.id, model, "limit-a", [99, 5]))),
  ).toEqual([...Array(2).fill("allowed"), ...Array(6).fill("model_quota")]);
});

it("users cannot claim calls or documents themselves", async () => {
  const client = await signIn(user);
  const { error } = await client.rpc("claim_ai_call", {
    p_user: other.id,
    p_model: "x",
    p_feature: "reading",
    p_user_limit: 1,
    p_model_limit: 1,
  });
  expect(error?.code).toBe("42501");
  const claimed = await client.rpc("claim_document", {
    p_document: randomUUID(),
    p_owner: user.id,
  });
  expect(claimed.error?.code).toBe("42501");
});
