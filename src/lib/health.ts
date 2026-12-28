import { createClient } from "@supabase/supabase-js";

export type HealthReport = {
  status: "ok" | "degraded";
  app: "ok";
  database: "ok" | "unreachable";
};

const DATABASE_TIMEOUT_MS = 5_000;

/** Runs a real query, so a paused or unmigrated database is reported. */
export async function checkHealth(
  url: string,
  publishableKey: string,
  timeoutMs = DATABASE_TIMEOUT_MS,
): Promise<HealthReport> {
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let failure: string | undefined;
  try {
    const { data, error } = await supabase
      .rpc("health_check")
      .abortSignal(AbortSignal.timeout(timeoutMs));
    if (error) failure = error.message;
    else if (data !== true) failure = "unexpected health_check result";
  } catch (error) {
    failure = error instanceof Error ? error.message : "unknown error";
  }

  if (failure !== undefined) {
    // Details stay in server logs; visitors only see "unreachable".
    console.error("Health check: database failed:", failure);
    return { status: "degraded", app: "ok", database: "unreachable" };
  }
  return { status: "ok", app: "ok", database: "ok" };
}
