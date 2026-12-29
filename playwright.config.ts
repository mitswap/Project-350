import { defineConfig, devices } from "@playwright/test";
import { assertSafeBundle } from "./tests/support/bundle";
import {
  assertSafeTestTarget,
  loadLocalEnv,
} from "./tests/support/test-target";

loadLocalEnv();
assertSafeTestTarget(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.DEV_SUPABASE_PROJECT_REF,
);

assertSafeBundle();

const PORT = 3100;
const DEV_PORT = 3101;

// Tests run against the production build, so run `npm run build` first. Only the
// styleguide uses `next dev`, because it does not exist in production.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  // Pages wait for a hosted database, and "next dev" compiles on first use.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // Pages are drawn by the processor here. More at once only cause timeouts.
  workers: process.env.CI ? undefined : 3,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "styleguide",
      testMatch: "styleguide.dev.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://127.0.0.1:${DEV_PORT}`,
      },
    },
    {
      name: "mobile",
      testIgnore: "*.dev.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "desktop",
      testIgnore: "*.dev.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: [
    {
      command: `npm run start -- --port ${PORT}`,
      url: `http://127.0.0.1:${PORT}`,
      reuseExistingServer: false,
      env: { AI_MODE: "mock" },
    },
    {
      command: `npm run dev -- --port ${DEV_PORT} --hostname 127.0.0.1`,
      url: `http://127.0.0.1:${DEV_PORT}/robots.txt`,
      reuseExistingServer: false,
      env: { AI_MODE: "mock" },
    },
  ],
});
