/**
 * Mobile Lighthouse scores for the landing page of the production build:
 * `npm run build`, then `npm run lighthouse`. Reports the median of three runs,
 * because single runs vary. Fails under the targets in MASTER_PROMPT.md, Phase 1.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const PORT = 3102;
const DEBUG_PORT = 9333;
const RUNS = 3;
const TARGETS = { performance: 80, accessibility: 95 } as const;
type Category = keyof typeof TARGETS;

const url = `http://127.0.0.1:${PORT}/`;
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--port", String(PORT)],
  { stdio: "ignore" },
);

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) break;
    const ok = await fetch(url).then(
      (response) => response.ok,
      () => false,
    );
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The app did not start. Run "npm run build" first.');
}

const heroes: (string | null)[] = [];

async function measure() {
  // Full Chromium uses the graphics chip; extra browser flags can be added.
  const browser = await chromium.launch({
    channel: "chromium",
    args: [`--remote-debugging-port=${DEBUG_PORT}`, ...process.argv.slice(2)],
  });
  try {
    const result = await lighthouse(url, {
      port: DEBUG_PORT,
      onlyCategories: Object.keys(TARGETS),
      logLevel: "error",
    });
    if (!result) throw new Error("Lighthouse returned nothing.");
    // Say which hero was measured: "3d", or "still" without a graphics chip.
    const page = await browser.newPage();
    await page.goto(url);
    await page.waitForSelector('[data-checked="true"]');
    await page.waitForTimeout(2000);
    heroes.push(await page.getAttribute("[data-hero]", "data-hero"));
    return result.lhr;
  } finally {
    await browser.close();
  }
}

try {
  await waitForServer();
  const reports = [];
  for (let run = 0; run < RUNS; run++) reports.push(await measure());
  mkdirSync("test-results", { recursive: true });
  writeFileSync("test-results/lighthouse.json", JSON.stringify(reports));

  for (const [category, target] of Object.entries(TARGETS)) {
    const scores = reports
      .map((r) =>
        Math.round((r.categories[category as Category]?.score ?? 0) * 100),
      )
      .sort((a, b) => a - b);
    const median = scores[Math.floor(RUNS / 2)]!;
    const passed = median >= target;
    console.log(
      `${passed ? "PASS" : "FAIL"} ${category}: ${median} (runs ${scores.join(", ")}, target ${target})`,
    );
    if (!passed) process.exitCode = 1;
  }
  console.log(`hero shown: ${heroes.join(", ")}`);
  for (const id of [
    "first-contentful-paint",
    "largest-contentful-paint",
    "total-blocking-time",
    "cumulative-layout-shift",
  ]) {
    console.log(
      `${id}: ${reports.map((r) => r.audits[id]?.displayValue).join(" | ")}`,
    );
  }
} finally {
  server.kill();
}
