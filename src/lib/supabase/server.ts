import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { parseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/** Acts as the signed-in user, so row level security applies. */
export async function serverClient() {
  const cookieStore = await cookies();
  const env = parseEnv(process.env);
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Pages cannot set cookies. proxy.ts has already refreshed them.
          }
        },
      },
    },
  );
}
