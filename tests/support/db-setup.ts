import { assertSafeTestTarget, loadLocalEnv } from "./test-target";

loadLocalEnv();
process.env.AI_MODE = "mock";
assertSafeTestTarget(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.DEV_SUPABASE_PROJECT_REF,
);
