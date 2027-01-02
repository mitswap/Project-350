import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { AiError, ModelError } from "./errors";
import { USER_DAILY } from "./limits";
import type { Models } from "./models";
import type { Task, TaskInput, TaskOutput } from "./tasks";

const CACHE_DAYS = 30;
const CALL_TIMEOUT_MS = 100_000;
const BACKOFF_MS = 2_000;
/** The limit counts requests per minute, so a short wait would not help. */
const RATE_LIMIT_BACKOFF_MS = 30_000;

type Context = {
  /** With the secret key: users cannot write the usage log or the cache. */
  admin: SupabaseClient<Database>;
  userId: string;
  models: Models;
  /** Time (as in Date.now()) at which the server may stop this request. */
  deadline: number;
};

/** The user is not in the hash but in the table's key, so nothing is shared. */
export function cacheKey(task: Task, model: string, { text, file }: TaskInput) {
  const hash = createHash("sha256");
  hash.update(JSON.stringify([task.name, task.version, model, text ?? null]));
  if (file) hash.update(file.mediaType).update(file.bytes);
  return hash.digest("hex");
}

/**
 * Runs one AI task: cache, first model, one retry, then the next
 * model. Everything it returns has passed the schema of the task.
 */
export async function runTask<T extends Task>(
  task: T,
  input: TaskInput,
  { admin, userId, models, deadline }: Context,
  /** For what a schema cannot check. An answer that fails is never cached. */
  isUsable: (output: TaskOutput<T>) => boolean = () => true,
): Promise<TaskOutput<T>> {
  const parse = (data: unknown) => {
    const result = task.schema.safeParse(data);
    if (!result.success) return null;
    const output = result.data as TaskOutput<T>;
    return isUsable(output) ? output : null;
  };
  const candidates = input.file ? models.pictures : models.text;
  let problem: AiError["code"] = "ai_app_quota";

  for (const model of candidates) {
    const key = cacheKey(task, model.name, input);
    const hit = parse(await recall(admin, userId, key));
    if (hit) {
      await admin.from("ai_usage").insert({
        user_id: userId,
        feature: task.feature,
        model: model.name,
        status: "cached",
      });
      return hit;
    }

    let backoff = BACKOFF_MS;
    for (
      let attempt = 1;
      attempt <= (model === candidates[0] ? 2 : 1);
      attempt++
    ) {
      if (attempt > 1) await wait(backoff);
      const timeLeft = deadline - Date.now();
      if (timeLeft < 5_000) throw new AiError("ai_busy");

      const { data: claim, error } = await admin.rpc("claim_ai_call", {
        p_user: userId,
        p_feature: task.feature,
        p_model: model.name,
        p_user_limit: USER_DAILY[task.feature],
        p_model_limit: model.dailyLimit,
      });
      if (error) throw new Error(`Claiming an AI call: ${error.message}`);
      if (claim.refusal === "user_quota") throw new AiError("ai_user_quota");
      if (claim.refusal) break;

      const started = Date.now();
      const log = (row: Database["public"]["Tables"]["ai_usage"]["Update"]) =>
        admin
          .from("ai_usage")
          .update({ latency_ms: Date.now() - started, ...row })
          .eq("id", String(claim.call_id));
      try {
        const answer = await model.call(
          task,
          input,
          AbortSignal.timeout(Math.min(CALL_TIMEOUT_MS, timeLeft)),
        );
        const data = parse(answer.data);
        const tokens = {
          input_tokens: answer.inputTokens,
          output_tokens: answer.outputTokens,
        };
        if (!data) {
          await log({ status: "error", ...tokens });
          throw new ModelError("invalid_output", "Not in the expected form");
        }
        await log({ status: "success", ...tokens });
        // Trying again after an empty answer must ask again.
        if (task.hasContent(data)) {
          await remember(admin, userId, key, data as NonNullable<Json>);
        }
        return data;
      } catch (cause) {
        const failed =
          cause instanceof ModelError
            ? cause
            : new ModelError(
                "retryable",
                cause instanceof Error ? cause.name : "Unknown error",
              );
        // Never the content: only which model, and what kind of problem.
        console.error(
          `AI ${task.name} on ${model.name}: ${failed.failure} (${failed.message})`,
        );
        const unreadable =
          failed.failure === "invalid_output" || failed.failure === "bad_input";
        if (failed.failure === "rate_limit") backoff = RATE_LIMIT_BACKOFF_MS;
        problem = unreadable ? "ai_invalid" : "ai_busy";
        if (failed.failure === "daily_quota") {
          await log({ status: "quota_exceeded" });
          problem = "ai_app_quota";
        } else if (failed.failure === "too_large") {
          await log({ status: "error" });
          problem = "ai_too_large";
        } else if (failed.failure !== "invalid_output") {
          await log({ status: "error" });
        }
        // The same request would be refused again.
        if (
          ["daily_quota", "refused", "bad_input", "too_large"].includes(
            failed.failure,
          )
        ) {
          break;
        }
      }
    }
  }
  throw new AiError(problem);
}

async function recall(
  admin: SupabaseClient<Database>,
  userId: string,
  key: string,
) {
  const { data } = await admin
    .from("ai_cache")
    .select("response")
    .match({ user_id: userId, key })
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data?.response;
}

/** A cache that cannot be written only costs quota, so it never fails a task. */
async function remember(
  admin: SupabaseClient<Database>,
  userId: string,
  key: string,
  response: NonNullable<Json>,
) {
  const now = Date.now();
  await admin
    .from("ai_cache")
    .delete()
    .lt("expires_at", new Date(now).toISOString());
  const { error } = await admin.from("ai_cache").upsert({
    user_id: userId,
    key,
    response,
    expires_at: new Date(now + CACHE_DAYS * 86_400_000).toISOString(),
  });
  if (error) console.error("AI cache:", error.message);
}
