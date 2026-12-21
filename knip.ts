/**
 * Knip finds unused files, exports and dependencies across the app and its packages. Void loads the
 * app's pages, routes, middleware, crons, workflows, auth, env and schema by path, so those are
 * entries. Packages are imported by deep path (`@graffiti/lib/server-only/...`), which knip follows.
 **/

import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  workspaces: {
    '.': {},
    'apps/graffiti': {
      entry: [
        'pages/**/*.{ts,tsx}',
        'routes/**/*.ts',
        'middleware/*.ts',
        'crons/*.ts',
        'workflows/*.ts',
        '{auth,env,void.config}.ts',
        'db/{schema,seed}.ts',
        'db/*.check.ts',
        'src/**/*.test.{ts,tsx}',
        // `vitest: false` below turns the vitest plugin off, so nothing else reaches this file.
        'vitest.config.ts',
      ],
      // Loading `vite.config.ts` loads `env.ts`, whose `defineEnv` proxy throws under knip's loader;
      // knip still reads the file's imports.
      vite: false,
      vitest: false,
      project: ['{src,pages,routes,middleware,crons,workflows,db}/**/*.{ts,tsx,css}', '*.ts'],
    },
    // These packages import each other in a cycle (lib, ui, trpc, ee, signing, email and app-tests).
    // `vp run -r` refuses a cyclic package graph, so the edge that closes each cycle is not declared.
    'packages/app-tests': {
      ignoreDependencies: ['@graffiti/ee', '@graffiti/trpc', '@graffiti/ui'],
      entry: ['e2e/**/*.spec.ts', 'raster/*.test.ts', 'scripts/*.{ts,mjs}'],
      project: ['**/*.{ts,mjs,css}'],
    },
    'packages/email': {
      ignoreDependencies: ['@graffiti/lib'],
      entry: ['**/*.test.{ts,tsx}', 'tailwind.config.{js,cjs}'],
      project: ['**/*.{ts,tsx,css}'],
    },
    'packages/lib': {
      ignoreDependencies: ['@graffiti/ee', '@graffiti/trpc', '@graffiti/ui'],
      entry: ['**/*.test.{ts,tsx}'],
      project: ['**/*.{ts,tsx,css}'],
    },
    'packages/signing': {
      ignoreDependencies: ['@graffiti/lib'],
      entry: ['**/*.test.{ts,tsx}'],
      project: ['**/*.{ts,tsx,css}'],
    },
    'packages/*': {
      // Tailwind loads `tailwind.config.*` by path, and the ui config pulls in `lib/recipient-colors.ts` for its safelist.
      entry: ['**/*.test.{ts,tsx}', 'tailwind.config.{js,cjs}'],
      project: ['**/*.{ts,tsx,css}'],
    },
  },
  // Knip only compiles `.css` where its Tailwind plugin runs (the app). The packages' stylesheets
  // pull in dependencies with `@import` and `@plugin`, so turn those into imports.
  compilers: {
    css: (text: string) =>
      [...text.matchAll(/@(?:import|plugin)\s+['"]([^'"]+)['"]/g)].map((match) => `import '${match[1]}';`).join('\n'),
  },
  // `tsrs` ships inside vite-plus, so no package.json lists it. CI runs `pnpm exec playwright` at the
  // root, where it is hoisted from `@playwright/test` in packages/app-tests.
  ignoreBinaries: ['tsrs', 'playwright'],
};

export default config;
