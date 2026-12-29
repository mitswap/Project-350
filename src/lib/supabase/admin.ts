import "server-only";
import { createClient } from "@supabase/supabase-js";
import { parseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/** Skips row level security. Use only after checking who is asking. */
export function adminClient() {
  const env = parseEnv(process.env);
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
