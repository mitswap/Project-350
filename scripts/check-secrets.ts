/**
 * Fails if a secret appears in any file git would commit, or in anything the
 * build sends to browsers: static files and prerendered pages. Run after
 * `npm run build`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findSecrets } from "./secret-patterns.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const STATIC_DIR = ".next/static";
const PAGES_DIR = ".next/server/app";
const SERVER_ONLY = [
  "SUPABASE_SECRET_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GROQ_API_KEY",
];
const knownValues = Object.fromEntries(
  SERVER_ONLY.map((name) => [name, process.env[name]]),
);

const repoFiles = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter((path) => path && existsSync(path));

function filesIn(dir: string): string[] {
  if (!existsSync(dir)) {
    console.error(`${dir} not found. Run "npm run build" first.`);
    process.exit(1);
  }
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

const browserFiles = [
  ...filesIn(STATIC_DIR),
  // Visitors receive prerendered output, but never the server JavaScript here.
  ...filesIn(PAGES_DIR).filter((path) => /\.(html|rsc|body|meta)$/.test(path)),
];

let failed = false;
for (const path of [...repoFiles, ...browserFiles]) {
  for (const kind of findSecrets(readFileSync(path, "utf8"), knownValues)) {
    console.error(`Possible secret in ${path}: ${kind}`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log(
  `No secrets in ${repoFiles.length} repo files or ${browserFiles.length} browser files.`,
);
