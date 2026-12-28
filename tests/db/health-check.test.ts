import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

it("lets a logged-out visitor call health_check", async () => {
  const env = parseEnv(process.env);
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false } },
  );
  const { data, error } = await supabase.rpc("health_check");
  expect(error).toBeNull();
  expect(data).toBe(true);
});
