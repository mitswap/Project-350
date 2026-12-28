import { existsSync } from "node:fs";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

/**
 * Automated tests may only use a local Supabase stack, or the one hosted
 * project explicitly named as the dev project. Everything else is refused, so
 * a wrong URL can never point the tests at production.
 */
export function assertSafeTestTarget(
  supabaseUrl: string | undefined,
  devProjectRef: string | undefined,
): string {
  if (!supabaseUrl) {
    throw new Error(
      "Tests need a database. Set NEXT_PUBLIC_SUPABASE_URL in .env.local (see .env.example).",
    );
  }
  const { hostname } = new URL(supabaseUrl);
  if (LOCAL_HOSTS.has(hostname)) return supabaseUrl;
  if (devProjectRef && hostname === `${devProjectRef}.supabase.co`) {
    return supabaseUrl;
  }
  throw new Error(
    `Refusing to run tests against ${hostname}. Tests must never touch production. ` +
      "If this really is easyprep-dev, set DEV_SUPABASE_PROJECT_REF to its project ref in .env.local.",
  );
}

/** Loads .env.local for tests. Variables already set (as in CI) win. */
export function loadLocalEnv() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
}
