import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { ModelError } from "./errors";
import { USER_DAILY, type Feature } from "./limits";

type Changes = Database["public"]["Tables"]["ai_usage"]["Update"];

/** Counts one request, before it is made. Refused when a daily limit is reached. */
export async function claimCall(
  admin: SupabaseClient<Database>,
  userId: string,
  feature: Feature,
  model: { name: string; dailyLimit: number },
) {
  const { data, error } = await admin.rpc("claim_ai_call", {
    p_user: userId,
    p_feature: feature,
    p_model: model.name,
    p_user_limit: USER_DAILY[feature],
    p_model_limit: model.dailyLimit,
  });
  if (error) throw new Error(`Claiming an AI call: ${error.message}`);
  const started = Date.now();
  return {
    refusal: data.refusal as "user_quota" | "model_quota" | null,
    log: (row: Changes) =>
      admin
        .from("ai_usage")
        .update({ latency_ms: Date.now() - started, ...row })
        .eq("id", String(data.call_id)),
  };
}

/** Logs which model failed and how, but never the content. */
export function asModelError(cause: unknown, task: string, model: string) {
  const failed =
    cause instanceof ModelError
      ? cause
      : new ModelError(
          "retryable",
          cause instanceof Error ? cause.name : "Unknown error",
        );
  console.error(
    `AI ${task} on ${model}: ${failed.failure} (${failed.message})`,
  );
  return failed;
}

/** The same request would be refused again. */
export const isFinal = ({ failure }: ModelError) =>
  ["daily_quota", "refused", "bad_input", "too_large"].includes(failure);
