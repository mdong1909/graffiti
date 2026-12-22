import { fileURLToPath } from "node:url";

import type { UserConfig } from "vite-plus";

/**
 * The unit test settings every package shares. A package's `vitest.config.ts` passes this to
 * `defineConfig`, merging its own plugins in with `mergeConfig` when it needs any.
 */
export const testConfig = (): UserConfig => ({
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["**/node_modules/**"],
    environment: "node",
    // A package with no tests yet still passes the root `pnpm test`.
    passWithNoTests: true,
    setupFiles: [fileURLToPath(new URL("./setup.ts", import.meta.url))],
    unstubGlobals: true,
    unstubEnvs: true,
    restoreMocks: true,
  },
});
