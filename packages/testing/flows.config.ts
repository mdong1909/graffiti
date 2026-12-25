import { defineConfig, devices } from "@playwright/test";

import { E2E_BASE_URL } from "./e2e/fixtures/dev-server";

/**
 * Takes the screenshots of a user flow for the design app (`.agents/skills/user-flow`). It has no
 * `webServer`, so unlike the suite it never resets the database: it uses the dev server you started.
 */
export default defineConfig({
  testDir: "./flows",
  testMatch: "*.flow.ts",
  workers: 1,
  timeout: 300_000,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: E2E_BASE_URL,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "light",
    actionTimeout: 15_000,
    navigationTimeout: 60_000,
    contextOptions: { reducedMotion: "reduce" },
  },
});
