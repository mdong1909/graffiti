/**
 * Knip finds unused files, exports and dependencies across the app and its packages. Void loads the
 * app's pages, routes, middleware, crons, workflows, auth, env and schema by path, so those are
 * entries. Packages are imported by deep path (`@graffiti/shared/utils/...`), which knip follows.
 **/

import type { KnipConfig } from "knip";

import { DESIGN_LANGUAGE_PATHS } from "./design-language-paths.ts";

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
        // package.json runs these with `vpx`, which knip doesn't follow.
        "db/setup-{estate,worktree}.ts",
        "db/testing/test-db-snapshot.ts",
        "db/*.check.ts",
        "{db,deploy}/*.test.ts",
        "src/**/*.test.{ts,tsx}",
        // `vitest: false` below turns the vitest plugin off, so nothing else reaches this file.
        "vitest.config.ts",
        "vitest.browser.config.ts",
        "src/browser-test-setup.ts",
      ],
      // Loading `vite.config.ts` loads `env.ts`, whose `defineEnv` proxy throws under knip's loader;
      // knip still reads the file's imports.
      vite: false,
      vitest: false,
      project: [
        "{src,pages,routes,middleware,crons,workflows,db,deploy}/**/*.{ts,tsx,css}",
        "*.ts",
      ],
      // @vitejs/plugin-react imports it at run time once `compiler: true` turns React Compiler on.
      ignoreDependencies: ["oxc-transform-react"],
    },
    "packages/testing": {
      entry: ["e2e/**/*.spec.ts", "flows/*.flow.ts", "**/*.test.ts", "scripts/*.{ts,mjs}"],
      project: ["**/*.{ts,mjs,css}"],
    },
    "packages/email": {
      entry: ["**/*.test.{ts,tsx}"],
      project: ["**/*.{ts,tsx,css}"],
    },
    "apps/design": {
      // The reference keeps its made-up data beside each demo, and exports a little more than it uses.
      ignoreIssues: { "src/{app,reference}/**": ["exports", "types", "enumMembers", "duplicates"] },
      entry: [
        "pages/**/*.{ts,tsx}",
        "middleware/*.ts",
        // Found by `src/sketches/index.ts` with a glob.
        "src/sketches/*/*.tsx",
        "src/**/*.test.ts",
        "vitest.config.ts",
        "void.config.ts",
      ],
      // Loading `vite.config.ts` would start Void in the repo's root and leave a `.void` folder there.
      vite: false,
      vitest: false,
      project: ["{src,pages,middleware}/**/*.{ts,tsx,css}", "*.ts"],
    },
    "packages/shared": SOURCE_PACKAGE,
    "packages/server": SOURCE_PACKAGE,
    "packages/client": SOURCE_PACKAGE,
    "packages/signing": {
      entry: ["**/*.test.{ts,tsx}"],
      project: ["**/*.{ts,tsx,css}"],
    },
    // Many of its exports are for pages still to be built, so ones nothing uses yet are fine.
    "packages/ui": {
      // Knip's vitest plugin only finds a config by its usual name.
      entry: ["vitest.browser.config.ts", "browser-test-setup.ts", "src/**/*.test.{ts,tsx}"],
      project: ["**/*.{ts,tsx,css}"],
      ignoreIssues: { "src/**": ["exports", "types", "enumMembers", "duplicates"] },
    },
    // `@nkzw/vite-plugin-fbtee` loads its compiler at run time.
    "packages/tooling": {
      ignoreDependencies: ["@nkzw/fbtee-compiler"],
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
  // CI runs `pnpm exec playwright` at the root, where it is hoisted from `@playwright/test` in
  // packages/testing.
  ignoreBinaries: ["playwright"],
  ignoreIssues: Object.fromEntries(
    DESIGN_LANGUAGE_PATHS.map((path) => [
      path,
      ["exports", "types", "enumMembers", "namespaceMembers", "duplicates"],
    ]),
  ),
};

export default config;
