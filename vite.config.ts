import cloudflare from '@cloudflare/oxlint-config/vite-plus';
import { defineConfig } from 'vite-plus';

const CHILD_PROCESS_PATHS = [
  { name: 'node:child_process', message: 'No child processes.' },
  { name: 'child_process', message: 'No child processes.' },
];

// None of these load in a Worker, so server code can't reach them. Only tests and scripts run on Node.
const PDFJS_LEGACY_PATTERNS = [
  {
    group: ['pdfjs-dist/legacy', 'pdfjs-dist/legacy/**'],
    message: 'The legacy pdf.js build is for Node. It only belongs in tests and packages/testing.',
  },
];

// The Playwright suite in packages/testing. Its shared Vitest setup (`config.ts`,
// `setup.ts`) is imported by every package's tests, so it keeps the stricter rules.
const TEST_SUITE_FILES = [
  'packages/testing/constants/**',
  'packages/testing/e2e/**',
  'packages/testing/scripts/**',
  'packages/testing/playwright.config.ts',
];

const KONVA_PATHS = [
  { name: 'konva', message: 'Konva belongs in client code, packages/lib/universal and the PDF backend.' },
  { name: 'konva/lib/Global', message: 'Konva belongs in client code, packages/lib/universal and the PDF backend.' },
];

export default defineConfig({
  staged: {
    '*.{ts,tsx,cts,mts,js,jsx,cjs,mjs,json,css}': 'vp check --fix',
  },
  fmt: {
    printWidth: 120,
    singleQuote: true,
    jsxSingleQuote: false,
    quoteProps: 'as-needed',
    trailingComma: 'all',
    semi: true,
    arrowParens: 'always',
    bracketSpacing: true,
    bracketSameLine: false,
    endOfLine: 'lf',
    sortPackageJson: false,
    // Sort only within blank-line separated blocks so the existing import grouping is kept.
    sortImports: { partitionByNewline: true, newlinesBetween: false },
    ignorePatterns: ['**/*.md', '**/*.mdx', '**/*.toml'],
  },
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [...cloudflare.ignorePatterns],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      // Apostrophes and quotes render fine in JSX text; escaping hundreds of them would only hurt readability.
      'react/no-unescaped-entities': 'off',
      // Adding dependencies changes when effects run; these were never enforced and need case-by-case review.
      'react/exhaustive-deps': 'off',
      // These rules check code for React Compiler, which this app does not use.
      'react/set-state-in-effect': 'off',
      'react/refs': 'off',
      'react/immutability': 'off',
      'react/purity': 'off',
      'react/preserve-manual-memoization': 'off',
      'react/incompatible-library': 'off',
      // shadcn/ui, Radix and pdf.js are written against namespace imports.
      'import-x/no-namespace': 'off',
      // Database errors, DOM nodes and Konva nodes are narrowed with instanceof; there is no better check.
      '@nkzw/no-instanceof': 'off',
      // cmdk styles its parts through these attribute selectors.
      'react/no-unknown-property': ['error', { ignore: ['cmdk-input-wrapper', 'cmdk-empty'] }],
    },
    overrides: [
      {
        // E2E tests read untyped API responses and assert on them directly; they do not ship.
        files: TEST_SUITE_FILES,
        rules: {
          'typescript/no-unsafe-type-assertion': 'off',
          'typescript/no-unsafe-assignment': 'off',
          'typescript/no-unsafe-member-access': 'off',
          'typescript/no-unsafe-call': 'off',
          'typescript/no-unsafe-return': 'off',
          'typescript/no-unsafe-argument': 'off',
          'quality/no-unsafe-dictionary-type': 'off',
          'quality/no-chained-type-assertions': 'off',
        },
      },
      {
        // Unit tests stay in one process, so the code they cover can't start one either; banning it
        // only in tests would let a test reach one through the code under test.
        files: ['apps/**', 'packages/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              paths: [...CHILD_PROCESS_PATHS, ...KONVA_PATHS],
              patterns: PDFJS_LEGACY_PATTERNS,
            },
          ],
        },
      },
      {
        // Konva draws the editor in the browser, the shared field and content renderers, and the PDF
        // backend, which gives it @graffiti/pdf-canvas to draw on instead of a browser canvas.
        files: [
          'apps/graffiti/pages/**',
          'apps/graffiti/src/client/**',
          'apps/graffiti/src/components/**',
          'packages/lib/client-only/**',
          'packages/lib/universal/**',
          'packages/lib/server-only/konva/**',
          'packages/lib/server-only/pdf/**',
        ],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              paths: [...CHILD_PROCESS_PATHS],
              patterns: PDFJS_LEGACY_PATTERNS,
            },
          ],
        },
      },
      {
        // The browser viewer and the page-image renderer load the legacy pdf.js build on purpose: it
        // runs in older browsers that lack the newer JS features the modern build needs.
        files: [
          'apps/graffiti/src/components/general/pdf-viewer/pdf-viewer.tsx',
          'apps/graffiti/src/utils/render-envelope-page-images.ts',
        ],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              paths: [...CHILD_PROCESS_PATHS],
            },
          ],
        },
      },
      {
        // These unit tests rasterize a PDF with pdf.js and a Node canvas to check where things landed.
        // They run on Node under Vitest and are never bundled.
        files: ['packages/lib/server-only/pdf/*.test.ts', 'packages/pdf-canvas/src/*.test.ts'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              paths: [...CHILD_PROCESS_PATHS],
            },
          ],
        },
      },
      {
        // Playwright specs and fixtures run on Node, where the legacy pdf.js build, a Node canvas
        // and Konva are how they read PDFs and draw test images.
        files: TEST_SUITE_FILES,
        rules: {
          'no-restricted-imports': ['error', { paths: CHILD_PROCESS_PATHS }],
        },
      },
      {
        // Unit tests run in one process: code under test takes its dependencies as parameters, and
        // anything that needs the real database, server or browser is a Playwright test instead.
        files: ['**/*.test.ts', '**/*.test.tsx'],
        rules: {
          'no-restricted-properties': [
            'error',
            ...['mock', 'doMock', 'unmock', 'doUnmock', 'importMock', 'hoisted'].map((property) => ({
              object: 'vi',
              property,
              message: 'No module mocking. Pass the dependency in instead.',
            })),
            {
              object: 'vi',
              property: 'resetModules',
              message: 'Export a factory or a reset for module-level state instead of importing it again.',
            },
          ],
        },
      },
      {
        files: ['**/*.tsx'],
        rules: {
          // Async JSX handlers such as onClick={async () => ...} are an accepted pattern here.
          'typescript/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
        },
      },
      {
        // Void loaders, actions and middleware throw redirects and HTTPExceptions to control navigation.
        files: ['apps/graffiti/**', 'packages/ee/server-only/signing/csc/assert-embed-service-session.ts'],
        rules: {
          'typescript/only-throw-error': 'off',
        },
      },
      {
        // CommonJS config files can only load dependencies with require().
        files: ['**/*.cjs', 'packages/email/tailwind.config.js', 'apps/graffiti/tailwind.config.ts'],
        rules: {
          'typescript/no-require-imports': 'off',
        },
      },
      {
        // ctx.fill() here is CanvasRenderingContext2D#fill, which the rule mistakes for Array#fill.
        files: ['packages/ui/primitives/signature-pad/signature-pad-draw.tsx'],
        rules: {
          'unicorn/no-array-fill-with-reference-type': 'off',
        },
      },
      {
        // These re-export CommonJS packages whose named exports the rule cannot see.
        files: ['packages/lib/universal/base64.ts'],
        rules: {
          'import-x/export': 'off',
        },
      },
      {
        // Seeds, scripts and tests print to the terminal;
        // app code uses the logger.
        files: ['packages/db/seed/**', 'scripts/**', ...TEST_SUITE_FILES, '**/*.test.ts'],
        rules: {
          'no-console': 'off',
        },
      },
    ],
    // Type errors are checked by each package's typecheck script, which runs framework type generation first.
    options: { typeCheck: false },
  },
});
