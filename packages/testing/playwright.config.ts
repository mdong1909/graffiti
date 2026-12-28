import os from "node:os";

import { checkCheckoutDatabase, LOCAL_DATABASE_URL } from "@db/worktree-database";
import { defineConfig, devices } from "@playwright/test";

import {
  ACRA_REGISTER_URL,
  APP_DIR,
  E2E_BASE_URL,
  E2E_PORT,
  OIDC_PROVIDER_URL,
  REPO_DIR,
} from "./e2e/fixtures/dev-server";

function calculateWorkers() {
  // The formula below gives a 4-vCPU runner one worker. Not `CI`: local headless runs set that too.
  if (process.env.GITHUB_ACTIONS) {
    return 2;
  }

  const total = os.cpus().length;

  // Reserve 2 cores for the system
  const usable = Math.max(total - 2, 1);

  // 1 worker per 2 cores, minimum 1
  const workers = Math.max(Math.floor(usable / 2), 1);

  // Max 6 workers
  return Math.min(workers, 6);
}

// The suite resets the database before it starts, so stop here if that would wipe someone else's.
const databaseProblem = checkCheckoutDatabase(REPO_DIR, process.env.DATABASE_URL);

if (databaseProblem) {
  throw new Error(databaseProblem);
}

// The test helpers write through `@db/client`, `void db seed` and the dev server read this one URL.
process.env.DATABASE_URL ??= LOCAL_DATABASE_URL;

// Each worker seeds through its own pool beside the server's. A pool defaults to ten connections, so ten
// uncapped workers exceed Postgres's 100 connections and seeds fail.
process.env.DATABASE_POOL_MAX ??= "5";

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/fixtures/global-setup.ts",
  fullyParallel: true,
  workers: 10, // See Projects where 10 is utilized for API tests. We're not running 10 workers for UI tests.
  maxFailures: process.env.CI ? 1 : undefined,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  // One retry, so a flaky test still shows as flaky in the report instead of passing on its fourth try.
  retries: 1,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [["html"], ["list"]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: E2E_BASE_URL,

    // Recording every test costs time on the passing ones; the retry of a failure records it.
    trace: "on-first-retry",
    video: "on-first-retry",

    /* Add explicit timeouts for actions */
    actionTimeout: 15_000,
    navigationTimeout: 30_000,

    contextOptions: {
      reducedMotion: "reduce",
    },

    /* Disable animations via cookie for more stable tests */
    storageState: {
      cookies: [
        {
          name: "__disable_animations",
          value: "true",
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax" as const,
        },
      ],
      origins: [],
    },
  },

  timeout: 60_000,

  /* Configure projects for major browsers */
  projects: [
    // Playwright hands out the global worker slots in project order, so the slow UI project
    // goes first and API tests fill the slots it leaves free. Listed the other way round,
    // API tests take every slot and UI tests wait for them.
    // Run UI Tests
    {
      name: "ui",
      testMatch: /e2e\/(?!api\/).*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1920, height: 1200 },
      },
      workers: calculateWorkers(),
    },
    // API Tests e2e/api/**/*.spec.ts
    {
      name: "api",
      testMatch: /e2e\/api\/.*\.spec\.ts/,
      // Limited by DB connections locally. A CI runner's single dev server is CPU-bound well before that.
      workers: process.env.CI ? 4 : 10,
    },

    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },

    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  // `void db seed` resets the database, applies the migrations and seeds it before the server starts.
  // A server that is already up is reused, so it keeps the data it was started with.
  webServer: [
    {
      command: "node e2e/fixtures/oidc-provider.ts",
      url: `${OIDC_PROVIDER_URL}/.well-known/openid-configuration`,
      reuseExistingServer: true,
    },
    {
      command: `pnpm exec void db seed && pnpm exec vp dev --port ${E2E_PORT} --strictPort`,
      cwd: APP_DIR,
      env: {
        OIDC_WELL_KNOWN: `${OIDC_PROVIDER_URL}/.well-known/openid-configuration`,
        ACRA_REGISTER_URL,
        OIDC_CLIENT_ID: "graffiti-e2e",
        OIDC_CLIENT_SECRET: "graffiti-e2e",
        OIDC_PROVIDER_LABEL: "Test Provider",
        // No test signs in to the account with 1,000 documents, which is for trying the app by hand.
        SKIP_MEDIUM_ACCOUNT_SEED: "true",
        // Tests make what they need, and count on finding only a little beside it.
        SKIP_DEMO_SEED: "true",
      },
      url: E2E_BASE_URL,
      reuseExistingServer: true,
      timeout: 180_000,
      stdout: "pipe",
      stderr: "pipe",
    },
  ],
});
