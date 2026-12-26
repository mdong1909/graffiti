import { defineConfig } from "@playwright/test";

import suite from "./playwright.config";

/**
 * Starts what the suite starts and keeps it up (`pnpm run dev:e2e`). The suite uses a server it finds on its port, so a
 * spec then skips the reset, the seed and the server's start. Its one "test" only waits, until you stop it.
 */
export default defineConfig({
  testDir: "./e2e/fixtures",
  testMatch: "keep-server-up.ts",
  globalSetup: suite.globalSetup,
  use: suite.use,
  webServer: suite.webServer,
  workers: 1,
  timeout: 0,
  reporter: "line",
});
