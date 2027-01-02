import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import {
  APICallError,
  embedMany,
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  streamText,
  type EmbeddingModel,
  type LanguageModel,
} from "ai";
import type { Env } from "@/lib/env";
import { EMBEDDING_SIZE } from "./embed";
import { ModelError } from "./errors";
import {
  GOOGLE_MODEL_DAILY,
  GROQ_MODEL_DAILY,
  GROQ_MODEL_DAILY_TUTOR,
} from "./limits";
import { mockCall, mockEmbed, mockStream } from "./mock";
import type { Task, TaskInput } from "./tasks";
import { MAX_ANSWER_TOKENS, type TutorPrompt } from "./tutor";

export type Answer = {
  data: unknown;
  inputTokens: number;
  outputTokens: number;
};

export type Model = {
  name: string;
  dailyLimit: number;
  call(task: Task, input: TaskInput, signal: AbortSignal): Promise<Answer>;
};

export type StreamPart =
  | { type: "text"; text: string }
  | {
      type: "end";
      /** The answer reached its length limit. */
      isCutOff: boolean;
      inputTokens: number;
      outputTokens: number;
    };
export type ChatModel = {
  name: string;
  dailyLimit: number;
  stream(prompt: TutorPrompt, signal: AbortSignal): AsyncIterable<StreamPart>;
};
export type TextEmbedder = {
  name: string;
  dailyLimit: number;
  embed(texts: string[], signal: AbortSignal): Promise<number[][]>;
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
    if (error.statusCode === 413) {
      return new ModelError("too_large", "Status 413");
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
        // Reading should copy, not vary.
        temperature: 0,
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

/** Thinking counts as part of the answer, and the limits per minute are small. */
const reasoningFor = (name: string) =>
  name.includes("gpt-oss")
    ? ({ reasoningEffort: "low" } as const)
    : name.includes("qwen")
      ? ({ reasoningEffort: "none" } as const)
      : {};

const streamWith = (model: LanguageModel, name: string): ChatModel["stream"] =>
  async function* ({ instructions, messages }, abortSignal) {
    try {
      const { fullStream } = streamText({
        model,
        instructions,
        messages,
        maxOutputTokens: MAX_ANSWER_TOKENS,
        maxRetries: 0,
        temperature: 0.3,
        abortSignal,
        providerOptions: { groq: reasoningFor(name) },
        // The default prints the whole error, which may quote the student.
        onError: () => {},
      });
      for await (const part of fullStream) {
        if (part.type === "error") throw part.error;
        if (part.type === "text-delta") yield { type: "text", text: part.text };
        if (part.type === "finish") {
          yield {
            type: "end",
            isCutOff: part.finishReason === "length",
            inputTokens: part.totalUsage.inputTokens ?? 0,
            outputTokens: part.totalUsage.outputTokens ?? 0,
          };
        }
      }
      // An abort ends the stream without an error.
      abortSignal.throwIfAborted();
    } catch (error) {
      throw toModelError(error);
    }
  };

const embedWith =
  (model: EmbeddingModel): TextEmbedder["embed"] =>
  async (values, abortSignal) => {
    try {
      const { embeddings } = await embedMany({
        model,
        values,
        maxRetries: 0,
        abortSignal,
        providerOptions: { google: { outputDimensionality: EMBEDDING_SIZE } },
      });
      return embeddings;
    } catch (error) {
      throw toModelError(error);
    }
  };

/** In the order in which they are tried. */
export type Models = {
  text: Model[];
  pictures: Model[];
  chat: ChatModel[];
  /** Null without Google: Groq has no free model for this. */
  embedding: TextEmbedder | null;
};

/** Google first, if it has a key. Groq alone is enough. */
export function modelsFor(env: Env): Models {
  if (env.AI_MODE === "mock") {
    const mock = {
      dailyLimit: 1_000_000,
      call: mockCall,
      stream: mockStream,
      embed: mockEmbed,
    };
    const main = { ...mock, name: "mock-main" };
    const fallback = { ...mock, name: "mock-fallback" };
    return {
      text: [main, fallback],
      pictures: [main],
      chat: [main, fallback],
      embedding: { ...mock, name: "mock-embedding" },
    };
  }
  // parseEnv has checked that the names below exist in live mode.
  const groq = createGroq({ apiKey: env.GROQ_API_KEY });
  const groqModel = (name = ""): Model & ChatModel => ({
    name,
    dailyLimit: GROQ_MODEL_DAILY,
    call: callWith(groq(name)),
    stream: streamWith(groq(name), name),
  });
  const google: (Model & ChatModel)[] = [];
  let embedding: TextEmbedder | null = null;
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const name = env.AI_MODEL_MAIN ?? "";
    const provider = createGoogleGenerativeAI({
      apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
    });
    google.push({
      name,
      dailyLimit: GOOGLE_MODEL_DAILY,
      call: callWith(provider(name)),
      stream: streamWith(provider(name), name),
    });
    const embedder = env.AI_MODEL_EMBED ?? "";
    embedding = {
      name: embedder,
      dailyLimit: GOOGLE_MODEL_DAILY,
      embed: embedWith(provider.embedding(embedder)),
    };
  }
  const text = groqModel(env.AI_MODEL_FALLBACK);
  const pictures = groqModel(env.AI_MODEL_VISION);
  return {
    text: [...google, text],
    pictures: [...google, pictures],
    // Both can write. The tutor stops early, so that papers can still be read.
    chat: [
      ...google,
      { ...text, dailyLimit: GROQ_MODEL_DAILY_TUTOR },
      { ...pictures, dailyLimit: GROQ_MODEL_DAILY_TUTOR },
    ],
    embedding,
  };
}
