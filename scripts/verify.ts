/**
 * Runs every check. Steps in one stage are independent and run side by side;
 * a stage starts only if the previous one passed.
 */
import { spawn } from "node:child_process";
import {
  assertSafeTestTarget,
  loadLocalEnv,
} from "../tests/support/test-target.ts";

// Real variables beat every .env file, so the build uses the same checked
// database as the tests, even if .env.production.local names another one.
loadLocalEnv();
assertSafeTestTarget(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.DEV_SUPABASE_PROJECT_REF,
);

const STAGES = [
  ["format:check", "lint", "typecheck", "test:unit"],
  ["test:db", "build"],
  ["check:secrets", "test:e2e"],
];

function run(script: string): Promise<boolean> {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(`npm run --silent ${script}`, {
      shell: true,
      env: { ...process.env, AI_MODE: "mock" },
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      const passed = code === 0;
      console.log(
        `\n=== ${passed ? "PASS" : "FAIL"} ${script} (${seconds}s)\n${output.trim()}`,
      );
      resolve(passed);
    });
  });
}

for (const stage of STAGES) {
  const results = await Promise.all(stage.map(run));
  if (results.includes(false)) {
    console.error("\nverify FAILED");
    process.exit(1);
  }
}
console.log("\nverify PASSED");
