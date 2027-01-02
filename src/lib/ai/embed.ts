import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Models } from "./models";
import { asModelError, claimCall } from "./usage";

/** Fixed in the database: document_chunks.embedding is vector(768). */
export const EMBEDDING_SIZE = 768;
const BATCH = 100;
const CALL_TIMEOUT_MS = 20_000;

/**
 * One vector for each text, or null if embeddings are unavailable for any reason. The
 * search then uses words only, so a problem here must never stop an answer.
 */
export async function embedTexts(
  texts: string[],
  {
    admin,
    userId,
    models: { embedding: model },
  }: {
    admin: SupabaseClient<Database>;
    userId: string;
    models: Pick<Models, "embedding">;
  },
): Promise<number[][] | null> {
  if (!model || texts.length === 0) return null;
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const { refusal, log } = await claimCall(admin, userId, "embedding", model);
    if (refusal) return null;
    try {
      const found = await model.embed(
        batch,
        AbortSignal.timeout(CALL_TIMEOUT_MS),
      );
      const isValid =
        found.length === batch.length &&
        found.every(
          (one) => one.length === EMBEDDING_SIZE && one.every(Number.isFinite),
        );
      await log({ status: isValid ? "success" : "error" });
      if (!isValid) return null;
      vectors.push(...found);
    } catch (cause) {
      const { failure } = asModelError(cause, "embedding", model.name);
      await log({
        status: failure === "daily_quota" ? "quota_exceeded" : "error",
      });
      return null;
    }
  }
  return vectors;
}
