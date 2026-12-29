import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import {
  APICallError,
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  type LanguageModel,
} from "ai";
import type { Env } from "@/lib/env";
import { ModelError } from "./errors";
import { FALLBACK_MODEL_DAILY, MAIN_MODEL_DAILY } from "./limits";
import { mockCall } from "./mock";
import type { Task, TaskInput } from "./tasks";

export type Answer = {
  data: unknown;
  inputTokens: number;
  outputTokens: number;
};

export type Model = {
  name: string;
  dailyLimit: number;
  readsFiles: boolean;
  call(task: Task, input: TaskInput, signal: AbortSignal): Promise<Answer>;
};

/** Google says which limit was hit only in the body of the error. */
export function toModelError(error: unknown): ModelError {
  if (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error)
  ) {
    return new ModelError("invalid_output", error.message);
  }
  if (APICallError.isInstance(error)) {
    const about = `${error.message} ${error.responseBody ?? ""}`;
    if (
      error.statusCode === 429 &&
      /per ?day|requests per day|\bRPD\b/i.test(about)
    ) {
      return new ModelError("daily_quota", "The daily limit is used up");
    }
    const failure =
      error.statusCode === 429
        ? "rate_limit"
        : error.isRetryable
          ? "retryable"
          : error.statusCode === 400 || error.statusCode === 422
            ? "bad_input"
            : "refused";
    return new ModelError(failure, `Status ${error.statusCode ?? "unknown"}`);
  }
  // Timeouts and broken connections. The name only: a message may quote input.
  return new ModelError(
    "retryable",
    error instanceof Error ? error.name : "Unknown error",
  );
}

const callWith =
  (model: LanguageModel): Model["call"] =>
  async (task, { text, file }, abortSignal) => {
    try {
      const result = await generateText({
        model,
        instructions: task.instructions,
        output: Output.object({ schema: task.schema }),
        messages: [
          {
            role: "user",
            content: [
              ...(file
                ? [
                    {
                      type: "file" as const,
                      data: file.bytes,
                      mediaType: file.mediaType,
                    },
                  ]
                : []),
              ...(text ? [{ type: "text" as const, text }] : []),
            ],
          },
        ],
        // run.ts retries, because every request must be counted.
        maxRetries: 0,
        abortSignal,
      });
      return {
        data: result.output,
        inputTokens: result.usage.inputTokens ?? 0,
        outputTokens: result.usage.outputTokens ?? 0,
      };
    } catch (error) {
      throw toModelError(error);
    }
  };

/** The main model, and the backup for text. */
export function modelsFor(env: Env): { main: Model; fallback: Model } {
  if (env.AI_MODE === "mock") {
    const mock = { dailyLimit: 1_000_000, call: mockCall };
    return {
      main: { ...mock, name: "mock-main", readsFiles: true },
      fallback: { ...mock, name: "mock-fallback", readsFiles: false },
    };
  }
  // parseEnv has checked that these exist in live mode.
  const google = createGoogleGenerativeAI({
    apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
  });
  const groq = createGroq({ apiKey: env.GROQ_API_KEY });
  const main = env.AI_MODEL_MAIN ?? "";
  const fallback = env.AI_MODEL_FALLBACK ?? "";
  return {
    main: {
      name: main,
      dailyLimit: MAIN_MODEL_DAILY,
      readsFiles: true,
      call: callWith(google(main)),
    },
    fallback: {
      name: fallback,
      dailyLimit: FALLBACK_MODEL_DAILY,
      readsFiles: false,
      call: callWith(groq(fallback)),
    },
  };
}
