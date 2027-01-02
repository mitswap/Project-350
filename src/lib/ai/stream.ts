import { setTimeout as wait } from "node:timers/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { AiError, ModelError } from "./errors";
import type { Models } from "./models";
import type { TutorPrompt } from "./tutor";
import { asModelError, claimCall, isFinal } from "./usage";

/** A model that says nothing for this long is not going to answer. */
const SILENCE_MS = 20_000;
const MIN_TIME_MS = 5_000;
const BACKOFF_MS = 2_000;

const CUT_OFF =
  "\n\n*The answer stops here because of its length limit. Ask me to continue.*";

type Context = {
  admin: SupabaseClient<Database>;
  userId: string;
  models: Pick<Models, "chat">;
  /** Aborted when the student stops the answer. Then this ends without an error. */
  signal: AbortSignal;
  /** Time (as in Date.now()) at which the server may stop this request. */
  deadline: number;
};

/**
 * The tutor's answer, piece by piece. Another model takes over only while nothing was
 * shown yet. Nothing is cached: "Try again" should give a new answer.
 */
export async function* streamTutor(
  prompt: TutorPrompt,
  { admin, userId, models, signal, deadline }: Context,
): AsyncGenerator<string> {
  let problem: AiError["code"] = "ai_app_quota";
  for (const model of models.chat) {
    const attempts = model === models.chat[0] ? 2 : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      if (attempt > 1) await wait(BACKOFF_MS);
      if (signal.aborted) return;
      const timeLeft = deadline - Date.now();
      if (timeLeft < MIN_TIME_MS) throw new AiError("ai_busy");
      const { refusal, log } = await claimCall(admin, userId, "tutor", model);
      if (refusal === "user_quota") throw new AiError("ai_user_quota");
      if (refusal) break;

      let hasText = false;
      const silence = new AbortController();
      const giveUp = () => silence.abort(new Error("Silence"));
      let timer = setTimeout(giveUp, SILENCE_MS);
      try {
        let tokens = {};
        for await (const part of model.stream(
          prompt,
          AbortSignal.any([
            signal,
            silence.signal,
            AbortSignal.timeout(timeLeft),
          ]),
        )) {
          clearTimeout(timer);
          timer = setTimeout(giveUp, SILENCE_MS);
          if (part.type === "text") {
            // Postgres cannot store this character.
            const text = part.text.replaceAll("\0", "");
            if (!text) continue;
            hasText ||= text.trim() !== "";
            yield text;
          } else {
            tokens = {
              input_tokens: part.inputTokens,
              output_tokens: part.outputTokens,
            };
            if (part.isCutOff && hasText) yield CUT_OFF;
          }
        }
        if (!hasText && !signal.aborted) {
          throw new ModelError("invalid_output", "No text");
        }
        await log({ status: "success", ...tokens });
        return;
      } catch (cause) {
        if (signal.aborted) {
          await log({ status: "success" });
          return;
        }
        const failed = asModelError(cause, "tutor", model.name);
        const isUsedUp = failed.failure === "daily_quota";
        await log({ status: isUsedUp ? "quota_exceeded" : "error" });
        problem = isUsedUp
          ? "ai_app_quota"
          : failed.failure === "too_large"
            ? "ai_too_large"
            : failed.failure === "invalid_output"
              ? "ai_invalid"
              : "ai_busy";
        // The student has already read the start of this answer.
        if (hasText) throw new AiError(problem);
        // Waiting for the next minute is too long in a chat: try the next model.
        if (isFinal(failed) || failed.failure === "rate_limit") break;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new AiError(problem);
}
