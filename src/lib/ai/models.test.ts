import { APICallError, NoObjectGeneratedError } from "ai";
import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";
import { modelsFor, toModelError } from "./models";
import { STRUCTURE_PAPER, STRUCTURE_SYLLABUS, TRANSCRIBE } from "./tasks";

const apiError = (statusCode: number, responseBody = "") =>
  new APICallError({
    message: "The secret question text",
    url: "https://ai.example",
    requestBodyValues: {},
    statusCode,
    responseBody,
  });

describe("toModelError", () => {
  it.each([
    [
      "a daily limit",
      429,
      "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
      "daily_quota",
    ],
    [
      "Groq's daily limit",
      429,
      "Limit reached on requests per day (RPD)",
      "daily_quota",
    ],
    [
      "a limit per minute",
      429,
      "GenerateRequestsPerMinutePerProject",
      "rate_limit",
    ],
    ["a broken server", 503, "", "retryable"],
    ["a bad request", 400, "", "bad_input"],
    ["a wrong key", 403, "", "refused"],
  ])("knows %s", (_name, status, body, failure) => {
    expect(toModelError(apiError(status, body)).failure).toBe(failure);
  });

  it("treats timeouts as worth a retry, and never repeats the content", () => {
    const error = toModelError(new DOMException("text", "TimeoutError"));
    expect(error).toMatchObject({
      failure: "retryable",
      message: "TimeoutError",
    });
    expect(toModelError(apiError(500)).message).not.toContain("secret");
  });

  it("knows an answer in the wrong form", () => {
    const error = Object.create(NoObjectGeneratedError.prototype) as object;
    Object.assign(error, {
      [Symbol.for("vercel.ai.error.AI_NoObjectGeneratedError")]: true,
    });
    expect(toModelError(error).failure).toBe("invalid_output");
  });
});

it("mock answers have the form that real answers must have", async () => {
  const { text: models } = modelsFor(
    parseEnv({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "x",
      SUPABASE_SECRET_KEY: "x",
      AI_MODE: "mock",
    }),
  );
  for (const task of [TRANSCRIBE, STRUCTURE_PAPER, STRUCTURE_SYLLABUS]) {
    for (const text of ["English", "বাংলা", "[mock:nothing]"]) {
      const { data } = await models[0]!.call(
        task,
        { text },
        AbortSignal.timeout(5000),
      );
      expect(task.schema.safeParse(data).success, `${task.name} ${text}`).toBe(
        true,
      );
    }
  }
});
