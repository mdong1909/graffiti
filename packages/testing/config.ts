import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

import type { UserConfig } from "vite-plus";

// Past this, starting another worker and importing the app in it takes longer than it saves (`vp test doctor`).
const MAX_WORKERS = 6;

/**
 * The unit test settings every package shares. A package's `vitest.config.ts` passes this to
 * `defineConfig`, merging its own plugins in with `mergeConfig` when it needs any.
 */
export const testConfig = (): UserConfig => ({
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    // Those run in Chromium, with `browserTestConfig`.
    exclude: ["**/node_modules/**", "**/*.browser.test.{ts,tsx}"],
    environment: "node",
    // Files in a worker share the modules they import, so each is evaluated once rather than once per file. Tests
    // can't count on fresh module state; `vp test doctor` checks that they don't, in a shuffled order.
    isolate: false,
    pool: "threads",
    // One core stays free for Vite, as in Vitest's own default.
    maxWorkers: Math.min(MAX_WORKERS, Math.max(availableParallelism() - 1, 1)),
    // Prints only failures and the totals. Naming a reporter drops Vitest's defaults, which annotate
    // failures on GitHub, so that one is added back there.
    reporters: process.env.GITHUB_ACTIONS === "true" ? ["agent", "github-actions"] : ["agent"],
    // A package with no tests yet still passes the root `pnpm test`.
    passWithNoTests: true,
    setupFiles: [fileURLToPath(new URL("./setup.ts", import.meta.url))],
    unstubGlobals: true,
    unstubEnvs: true,
    restoreMocks: true,
  },
});
