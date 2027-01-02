import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { analyse } from "@/lib/analysis/analyse";
import { loadSubject } from "@/lib/analysis/load";
import { matchSubject } from "@/lib/analysis/match";
import {
  onboard,
  signIn,
  testUsers,
  type Client,
  type TestUser,
} from "../support/users";

const users = testUsers();
const { admin } = users;
let owner: TestUser;
let client: Client;
let stranger: Client;

beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  [owner] = await Promise.all([users.create()]);
  client = await signIn(owner);
  await onboard(client, "student");
  await admin
    .from("profiles")
    .update({ ai_notice_at: new Date().toISOString() })
    .eq("id", owner.id);
  stranger = await signIn(await users.create());
  await onboard(stranger, "student");
}, 60_000);
afterAll(() => users.cleanUp(), 60_000);

const review = async (
  subject_id: string | null,
  kind: "paper" | "syllabus",
  draft: object,
) => {
  const { data, error } = await client
    .from("documents")
    .insert({
      owner_id: owner.id,
      subject_id,
      kind,
      file_name: "test",
      source_text: "",
      status: "review",
      sha256: createHash("sha256").update(randomUUID()).digest("hex"),
    })
    .select("id")
    .single();
  if (error) throw error;
  const save = kind === "paper" ? "save_paper" : "save_syllabus";
  const saved = await client.rpc(save, {
    p_document: data.id,
    p_draft: draft as never,
  });
  if (saved.error) throw saved.error;
  return saved.data as string;
};
const addSyllabus = (subject: string | null, ...topics: string[]) =>
  review(subject, "syllabus", {
    subjectName: "Data Structures",
    chapters: [{ title: "All", topics }],
  });
const addPaper = (subject: string, year: number, ...bodies: string[]) =>
  review(subject, "paper", {
    examName: "Final",
    year,
    questions: bodies.map((body) => ({
      number: null,
      body,
      type: null,
      marks: 5,
    })),
  });
const see = async (subject: string, as: Client = client) => {
  const data = (await loadSubject(as, owner.id, subject))!;
  const result = analyse(data);
  return {
    ...result,
    data,
    pending: result.pending.length,
    topic: (title: string) => result.topics.find((t) => t.title === title)!,
  };
};
const correct = (question: string, topic: string | null, as = client) =>
  as.rpc("set_question_topic", {
    p_question: question,
    p_topic: topic as string,
  });
const match = (subject: string) => matchSubject(admin, owner.id, subject);

describe.concurrent("matching", () => {
  it("matches, asks about guesses, and a correction changes the stars", async () => {
    const subject = await addSyllabus(null, "Stacks", "Merge sort", "Graphs");
    await addPaper(
      subject,
      2023,
      "Define a stack.",
      "Explain merge sort. [mock:unsure]",
      "Who wrote this paper?",
    );
    expect((await see(subject)).pending).toBe(3);
    await match(subject);
    const before = await see(subject);
    expect(before.pending).toBe(0);
    expect(before.topic("Stacks")).toMatchObject({ stars: 5 });
    expect(before.topic("Merge sort").stars).toBe(0);
    expect(before.toCheck).toHaveLength(2);

    const [guess, unknown] = before.toCheck;
    const graphs = before.topic("Graphs").id;
    expect((await correct(guess!.id, graphs)).error).toBeNull();
    expect((await correct(unknown!.id, null)).error).toBeNull();
    const after = await see(subject);
    expect(after.topic("Graphs")).toMatchObject({
      stars: 5,
      sources: [{ id: guess!.id, confirmed: true }],
    });
    expect(after.toCheck).toEqual([]);
    expect(after.outside).toHaveLength(1);

    // A job that started earlier cannot undo the correction.
    const { data: saved } = await admin.rpc("save_matches", {
      p_owner: owner.id,
      p_syllabus: after.data.syllabusId!,
      p_matches: [
        { question: guess!.id, topic: null, confidence: 0, confirmed: false },
      ],
    });
    expect(saved).toBe(0);
    expect((await see(subject)).topic("Graphs").stars).toBe(5);
  });

  it("a new syllabus starts again, but keeps the student's decisions", async () => {
    const subject = await addSyllabus(null, "Stacks", "Graphs");
    await addPaper(subject, 2023, "Define a stack.", "Something else");
    await match(subject);
    const first = await see(subject);
    await correct(first.toCheck[0]!.id, first.topic("Graphs").id);

    await addSyllabus(subject, "graphs", "Stacks and queues");
    expect((await see(subject)).pending).toBe(2);
    await match(subject);
    const second = await see(subject);
    expect(second.topic("graphs").sources).toMatchObject([{ confirmed: true }]);
    expect(second.topic("Stacks and queues").sources).toHaveLength(1);
    // A topic of the old version is refused.
    const old = await correct(
      second.topic("graphs").sources[0]!.id,
      first.topic("Stacks").id,
    );
    expect(old.error?.code).toBe("P0002");

    // Deleting the new version brings back the old one. AI starts again, but the
    // student's decision was not in the deleted version.
    await client.from("syllabi").delete().eq("id", second.data.syllabusId!);
    expect(await see(subject)).toMatchObject({
      pending: 2,
      data: { syllabusId: first.data.syllabusId },
    });
    await match(subject);
    expect((await see(subject)).topic("Graphs").sources).toMatchObject([
      { confirmed: true },
    ]);
  });

  it("parallel jobs work once, and a stopped job can be taken over", async () => {
    const subject = await addSyllabus(null, "Stacks");
    const claim = () =>
      admin.rpc("claim_matching", { p_subject: subject, p_owner: owner.id });
    const claims = await Promise.all([claim(), claim(), claim(), claim()]);
    expect(claims.filter(({ data }) => data)).toHaveLength(1);
    await addPaper(subject, 2023, "Define a stack.");
    await match(subject);
    expect((await see(subject)).pending).toBe(1);
    await admin
      .from("subjects")
      .update({
        matching_started_at: new Date(Date.now() - 3_600_000).toISOString(),
      })
      .eq("id", subject);
    await match(subject);
    expect(await see(subject)).toMatchObject({
      pending: 0,
      data: { isRunning: false, problem: null },
    });
  });

  it("keeps finished batches when AI fails, and says why", async () => {
    const subject = await addSyllabus(null, "Stacks");
    const good = Array.from({ length: 25 }, (_, i) => `Stack question ${i}`);
    // The first batch is the broken one: it must not block the second.
    await addPaper(subject, 2023, "[mock:malformed]", ...good, ...good);
    await match(subject);
    expect(await see(subject)).toMatchObject({
      pending: 25,
      data: { isRunning: false, problem: "ai_invalid" },
    });
  });
});

it("no topic stays no topic in a new syllabus, unless the student agrees", async () => {
  const subject = await addSyllabus(null, "Graphs");
  await addPaper(subject, 2023, "Define a stack.", "Who wrote this?");
  await match(subject);
  for (const { id } of (await see(subject)).toCheck) await correct(id, null);
  await addSyllabus(subject, "Stacks");
  await match(subject);
  const result = await see(subject);
  expect(result.outside.map(({ body }) => body)).toEqual(["Who wrote this?"]);
  expect(result.toCheck.map(({ body }) => body)).toEqual(["Define a stack."]);
  expect(result.topic("Stacks").stars).toBe(0);
});

it("a syllabus that is too long for AI is explained", async () => {
  const subject = await addSyllabus(null, "Stacks");
  await addPaper(subject, 2023, "[mock:too-large]");
  await match(subject);
  expect((await see(subject)).data.problem).toBe("ai_too_large");
});

it("sends nothing to AI before the notice is accepted", async () => {
  const subject = await addSyllabus(null, "Stacks");
  await addPaper(subject, 2023, "Define a stack.");
  const accept = (ai_notice_at: string | null) =>
    admin.from("profiles").update({ ai_notice_at }).eq("id", owner.id);
  await accept(null);
  await match(subject);
  const waiting = await see(subject);
  expect(waiting).toMatchObject({ pending: 1, data: { problem: null } });
  // Matching by hand needs no AI.
  await correct(waiting.data.questions[0]!.id, waiting.topic("Stacks").id);
  expect((await see(subject)).topic("Stacks").stars).toBe(5);
  await accept(new Date().toISOString());
});

it("strangers can do nothing with a subject or its questions", async () => {
  const subject = await addSyllabus(null, "Stacks");
  await addPaper(subject, 2023, "Define a stack.");
  const { data, topic } = await see(subject);
  const question = data.questions[0]!.id;
  const refused = await correct(question, topic("Stacks").id, stranger);
  expect(refused.error?.code).toBe("P0002");
  expect(await loadSubject(stranger, owner.id, subject)).toBeNull();
  await matchSubject(admin, randomUUID(), subject);
  expect((await see(subject)).pending).toBe(1);
  for (const [name, args] of [
    ["claim_matching", { p_subject: subject, p_owner: owner.id }],
    [
      "save_matches",
      { p_owner: owner.id, p_syllabus: data.syllabusId!, p_matches: [] },
    ],
  ] as const) {
    expect((await client.rpc(name, args as never)).error?.code).toBe("42501");
  }
});
