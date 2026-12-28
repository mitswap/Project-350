import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { assertSafeTestTarget } from "./test-target";

const DIR = ".next/static";

/**
 * The build copies the Supabase address into the browser code, so an old build
 * could point the browser at production whatever .env.local says now.
 */
export function assertSafeBundle() {
  if (!existsSync(DIR)) throw new Error('Run "npm run build" first.');
  const expected = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const code = readdirSync(DIR, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".js"))
    .map((path) => readFileSync(join(DIR, path), "utf8"));
  const hosts = new Set(
    code.join("\n").match(/https:\/\/[a-z0-9]+\.supabase\.co\b/g),
  );
  for (const host of hosts) {
    assertSafeTestTarget(host, process.env.DEV_SUPABASE_PROJECT_REF);
  }
  if (!code.some((text) => text.includes(expected))) {
    throw new Error(
      'The build in .next uses another database. Run "npm run build" again.',
    );
  }
}
