import react from "@vitejs/plugin-react";
import type { UserConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

import { mouseCommands } from "./mouse-commands.ts";

/**
 * The settings for tests that run in Chromium (`x.browser.test.ts`, `x.browser.test.tsx`), for a package's `vitest.browser.config.ts`.
 * They draw a component on its own, with no server, database or sign-in. The package adds the design language's
 * plugins itself: this one can't import `@graffiti/tooling`, which depends on `@graffiti/shared`, whose tests need this one.
 */
export const browserTestConfig = (): UserConfig => ({
  // With React Compiler, as the apps build them: it decides when a component's effects run again.
  plugins: [react({ compiler: true })],
  optimizeDeps: {
    // Only the compiled JSX imports it, so Vite would find it late and reload the page in the middle of a run.
    include: ["react/jsx-dev-runtime"],
    // Vite keeps its list of dependencies until the lockfile changes. One a test has started to import since would be
    // found late too, as after switching branches.
    force: true,
  },
  test: {
    include: ["**/*.browser.test.{ts,tsx}"],
    exclude: ["**/node_modules/**"],
    reporters: process.env.GITHUB_ACTIONS === "true" ? ["agent", "github-actions"] : ["agent"],
    passWithNoTests: true,
    restoreMocks: true,
    unstubGlobals: true,
    testTimeout: 15_000,
    expect: { poll: { timeout: 5000 } },
    browser: {
      enabled: true,
      headless: true,
      // Mantine's transitions and the theme's follow it, so nothing is clicked while it still moves.
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
      instances: [{ browser: "chromium" }],
      viewport: { width: 1400, height: 1000 },
      screenshotFailures: false,
      commands: mouseCommands,
    },
  },
});
