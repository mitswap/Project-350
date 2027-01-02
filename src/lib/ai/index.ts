import type { SupabaseClient } from "@supabase/supabase-js";
import { parseEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";
import { modelsFor } from "./models";
import { runTask } from "./run";
import {
  MATCH_TOPICS,
  STRUCTURE_PAPER,
  STRUCTURE_SYLLABUS,
  TRANSCRIBE,
  type TaskOutput,
} from "./tasks";

export { AiError } from "./errors";

/** True while answers are fixed samples. Pages must say so. */
export const isMockAi = () => parseEnv(process.env).AI_MODE === "mock";

/** Cached answers repeat what a document said, so they go when it is deleted. */
export async function forgetAnswers(
  admin: SupabaseClient<Database>,
  userId: string,
) {
  const { error } = await admin.from("ai_cache").delete().eq("user_id", userId);
  if (error) console.error("Clearing the AI cache failed:", error.message);
}

/** The only way for the rest of the app to use AI. */
export function aiFor(
  admin: SupabaseClient<Database>,
  userId: string,
  deadline: number,
) {
  const context = {
    admin,
    userId,
    deadline,
    models: modelsFor(parseEnv(process.env)),
  };
  return {
    readPicture: (jpeg: Uint8Array) =>
      runTask(
        TRANSCRIBE,
        { file: { bytes: jpeg, mediaType: "image/jpeg" } },
        context,
      ),
    readSyllabus: (text: string) =>
      runTask(STRUCTURE_SYLLABUS, { text }, context),
    readPaper: (text: string) => runTask(STRUCTURE_PAPER, { text }, context),
    matchTopics: (
      text: string,
      isUsable: (output: TaskOutput<typeof MATCH_TOPICS>) => boolean,
    ) => runTask(MATCH_TOPICS, { text }, context, isUsable),
  };
}
