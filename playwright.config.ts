import { defineConfig, devices } from "@playwright/test";
import {
  assertSafeTestTarget,
  loadLocalEnv,
} from "./tests/support/test-target";

loadLocalEnv();
assertSafeTestTarget(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.DEV_SUPABASE_PROJECT_REF,
);

const PORT = 3100;

// Tests run against the production build, so run `npm run build` first.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    env: { AI_MODE: "mock" },
  },
});
