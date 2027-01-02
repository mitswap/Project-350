import { z } from "zod";
import { TUTOR_MODES } from "@/lib/ai/tutor";
import type { AiErrorCode } from "@/lib/ai/errors";
import type { Message, Source } from "./citations";

/** What the browser and /api/tutor send each other. */

export const MAX_QUESTION = 2_000;

export const questionSchema = z.object({
  /** Chosen by the browser, so that a new chat has its address from the start. */
  threadId: z.uuid(),
  /** Only used for a new chat. Null: all subjects. */
  subjectId: z.uuid().nullable(),
  mode: z.enum(TUTOR_MODES),
  /**
   * Also chosen by the browser. Sending a question again with its id answers it again,
   * whether or not it was saved the first time.
   */
  questionId: z.uuid(),
  question: z
    .string()
    .transform((text) => text.replaceAll("\0", "").toWellFormed().trim())
    .pipe(z.string().min(1).max(MAX_QUESTION)),
});
export type Question = z.infer<typeof questionSchema>;

export type TutorError =
  AiErrorCode | "signed_out" | "needs_notice" | "not_found" | "unknown";

/** One JSON object for each line of the response. */
export type TutorEvent =
  /** What the answer may cite. Always first. */
  | { type: "sources"; sources: Source[] }
  | { type: "text"; text: string }
  | { type: "done"; message: Message; left: number }
  | { type: "error"; code: TutorError; left?: number };

/** Calls `onEvent` for every complete line. */
export async function readEvents(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: TutorEvent) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    const lines = (rest + decoder.decode(value, { stream: !done })).split("\n");
    rest = done ? "" : (lines.pop() ?? "");
    for (const line of lines) if (line) onEvent(JSON.parse(line));
    if (done) return;
  }
}
