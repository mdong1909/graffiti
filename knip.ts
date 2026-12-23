/**
 * Knip finds unused files, exports and dependencies across the app and its packages. Void loads the
 * app's pages, routes, middleware, crons, workflows, auth, env and schema by path, so those are
 * entries. Packages are imported by deep path (`@graffiti/shared/utils/...`), which knip follows.
 **/

import type { KnipConfig } from "knip";

// The exports map serves every file (`"./*": "./src/*"`), which makes each one an entry, and knip leaves
// an entry's exports alone unless told to check them.
const SOURCE_PACKAGE = {
  includeEntryExports: true,
  project: ["**/*.{ts,css}"],
};

const config: KnipConfig = {
  workspaces: {
    ".": {},
    "apps/graffiti": {
      entry: [
        "pages/**/*.{ts,tsx}",
        "routes/**/*.ts",
        "middleware/*.ts",
        "crons/*.ts",
        "workflows/*.ts",
        "{auth,env,void.config}.ts",
        "db/{schema,seed}.ts",
        // Seeds the E2E helpers import, and ones run by hand.
        "db/seed/*.ts",
        "db/*.check.ts",
        "db/*.test.ts",
        "src/**/*.test.{ts,tsx}",
        // `vitest: false` below turns the vitest plugin off, so nothing else reaches this file.
        "vitest.config.ts",
      ],
      // Loading `vite.config.ts` loads `env.ts`, whose `defineEnv` proxy throws under knip's loader;
      // knip still reads the file's imports.
      vite: false,
      vitest: false,
      project: ["{src,pages,routes,middleware,crons,workflows,db}/**/*.{ts,tsx,css}", "*.ts"],
      // @vitejs/plugin-react imports it at run time once `compiler: true` turns React Compiler on.
      ignoreDependencies: ["oxc-transform-react"],
    },
    "packages/testing": {
      entry: ["e2e/**/*.spec.ts", "**/*.test.ts", "scripts/*.{ts,mjs}"],
      project: ["**/*.{ts,mjs,css}"],
    },
    "packages/email": {
      entry: ["**/*.test.{ts,tsx}"],
      project: ["**/*.{ts,tsx,css}"],
    },
    "packages/shared": SOURCE_PACKAGE,
    "packages/server": SOURCE_PACKAGE,
    "packages/client": SOURCE_PACKAGE,
    "packages/signing": {
      entry: ["**/*.test.{ts,tsx}"],
      project: ["**/*.{ts,tsx,css}"],
    },
    "packages/*": {
      project: ["**/*.{ts,tsx,css}"],
    },
  },
  // Knip only compiles `.css` where its Tailwind plugin runs (the app). The packages' stylesheets
  // pull in dependencies with `@import` and `@plugin`, so turn those into imports.
  compilers: {
    css: (text: string) =>
      [...text.matchAll(/@(?:import|plugin)\s+['"]([^'"]+)['"]/g)]
        .map((match) => `import '${match[1]}';`)
        .join("\n"),
  },
  // `tsrs` ships inside vite-plus, so no package.json lists it. CI runs `pnpm exec playwright` at the
  // root, where it is hoisted from `@playwright/test` in packages/testing.
  ignoreBinaries: ["tsrs", "playwright"],
  // A copy of the gravity repo's theme, kept as it is there so it can be compared and updated; graffiti uses only
  // part of it (`primitives/ui-provider.tsx` stands in for `provider.tsx`).
  ignoreIssues: {
    "packages/ui/gravity/**": ["files", "exports", "types", "duplicates"],
  },
};

export default config;
