/**
 * Starts Vitest from the real spelling of the project path. A Windows terminal
 * may be in "e:" while Vite resolves "E:"; Vitest then loads twice, and every
 * test file fails before it runs. By the time vitest.config.ts is read it is
 * too late to correct this.
 */
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const root = realpathSync.native(process.cwd());
const { status } = spawnSync(
  process.execPath,
  [
    join(root, "node_modules/vitest/vitest.mjs"),
    "run",
    ...process.argv.slice(2),
  ],
  { cwd: root, stdio: "inherit" },
);
process.exit(status ?? 1);
