import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";
import type { OxlintOverride } from "vite-plus/lint";

import { DESIGN_LANGUAGE_PATHS } from "./design-language-paths.ts";

const CHILD_PROCESS_PATHS = [
  { name: "node:child_process", message: "No child processes." },
  { name: "child_process", message: "No child processes." },
];

// None of these load in a Worker, so server code can't reach them. Only tests and scripts run on Node.
const PDFJS_LEGACY_PATTERNS = [
  {
    group: ["pdfjs-dist/legacy", "pdfjs-dist/legacy/**"],
    message: "The legacy pdf.js build is for Node. It only belongs in tests and packages/testing.",
  },
];

// The Playwright suite in packages/testing. Its shared Vitest setup (`config.ts`,
// `setup.ts`) is imported by every package's tests, so it keeps the stricter rules.
const TEST_SUITE_FILES = [
  "packages/testing/constants/**",
  "packages/testing/e2e/**",
  "packages/testing/flows/**",
  "packages/testing/flows.config.ts",
  "packages/testing/scripts/**",
  "packages/testing/playwright.config.ts",
];

const KONVA_PATHS = [
  {
    name: "konva",
    message: "Konva belongs in client code, packages/shared and the PDF backend.",
  },
  {
    name: "konva/lib/Global",
    message: "Konva belongs in client code, packages/shared and the PDF backend.",
  },
];

// Which packages each package may import, as in gravity: a package imports only the ones listed, and
// nothing in `packages/` imports the app or `void`. The app hands them what they need in
// `apps/graffiti/src/server/setup.ts`. `shell` does use `@void/react`, for its links.
const PACKAGE_IMPORTS = {
  "pdf-canvas": [],
  tooling: ["shared"],
  shared: ["pdf-canvas"],
  client: ["shared"],
  email: ["shared"],
  signing: ["shared"],
  server: ["shared", "email", "signing", "pdf-canvas"],
  ui: ["shared", "client", "assets"],
  charts: ["shared", "ui"],
  shell: ["shared", "client", "ui", "charts"],
};

const VOID_PATTERN = {
  group: ["void", "void/**"],
  message: "Only the app's Void adapters import Void; take what you need from the caller.",
};

const packageBoundary = (name: string, allowed: ReadonlyArray<string>) => [
  VOID_PATTERN,
  {
    group: ["~/**", "@db/**", "@schema", "@schema/**"],
    message: "A package never imports the app.",
  },
  {
    group: Object.keys(PACKAGE_IMPORTS)
      .filter((other) => other !== name && !allowed.includes(other))
      .map((other) => `@graffiti/${other}/**`),
    message: `@graffiti/${name} may not import this package (PACKAGE_IMPORTS in vite.config.ts).`,
  },
];

// The server code that is written against Void. The rest takes what it needs as parameters or through
// `setup.ts`, so unit tests can run it on Node.
const VOID_ADAPTERS = [
  "apps/graffiti/src/server/account-route.ts",
  "apps/graffiti/src/server/call-route-as.ts",
  "apps/graffiti/src/server/fate/page-reads.ts",
  "apps/graffiti/src/server/fate/server.ts",
  "apps/graffiti/src/server/open-page-as.ts",
  "apps/graffiti/src/server/r2-storage-provider.ts",
  "apps/graffiti/src/server/rate-limit.ts",
  "apps/graffiti/src/server/request-state.ts",
  "apps/graffiti/src/server/require-session.ts",
  "apps/graffiti/src/server/setup.ts",
  "apps/graffiti/src/server/site-settings-cache.ts",
  "apps/graffiti/src/tools/esignature/signing/sign-token-route.server.ts",
  "apps/graffiti/src/tools/files/receive-files-email.server.ts",
  "apps/graffiti/src/tools/files/receive-files-email.server.test.ts",
  // Signs a unit test in, where Void's auth middleware does it in the Worker.
  "apps/graffiti/src/server/fate/call-fate-as.ts",
];

// A tool keeps its browser and Worker code in one folder, so the file name says which is which.
const TOOL_SERVER_FILES = [
  "apps/graffiti/src/tools/**/*.server.ts",
  "apps/graffiti/src/tools/**/*.server.test.ts",
];

// Types are erased from the build, so a page can still take its loader's.
const SERVER_FILE_PATTERN = {
  group: ["**/*.server", "**/*.server.ts"],
  allowTypeImports: true,
  message: "A .server.ts file runs only in the Worker. Browser code may import only its types.",
};

export default defineConfig({
  staged: {
    "*.{ts,tsx,cts,mts,js,jsx,cjs,mjs,json,css}": "vp check --fix --continue-on-error",
  },
  // Gravity's format: Oxfmt's defaults, leaving generated files alone.
  fmt: {
    sortImports: true,
    sortPackageJson: true,
    ignorePatterns: ["**/.fate/**", "**/db/migrations/meta/**"],
  },
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    // The design system and its reference came in with their own style. Move a file out of here as it's reworked.
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      "packages/ui/src/*",
      ...DESIGN_LANGUAGE_PATHS,
      "apps/design/src/{app,reference}/**",
    ],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      // Apostrophes and quotes render fine in JSX text; escaping hundreds of them would only hurt readability.
      "react/no-unescaped-entities": "off",
      // Cloudflare's config has the rest of React's rules. An effect that must not re-run for a value it reads
      // reads it through `useEffectEvent`, rather than leaving it out of the dependencies.
      "react/exhaustive-deps": "error",
      "react/capitalized-calls": "error",
      "react/hooks": "error",
      "react/iframe-missing-sandbox": "error",
      "react/jsx-boolean-value": "error",
      "react/jsx-curly-brace-presence": "error",
      "react/jsx-no-useless-fragment": ["error", { allowExpressions: true }],
      "react/no-deriving-state-in-effects": "error",
      // React Compiler skips a component that suppresses the hook rules.
      "react/rule-suppression": "error",
      "react/self-closing-comp": "error",
      "react/style-prop-object": "error",
      "react/void-use-memo": "error",
      // React, pdf.js and the Drizzle schema are imported as namespaces.
      "import-x/no-namespace": "off",
      // Database errors, DOM nodes and Konva nodes are narrowed with instanceof; there is no better check.
      "@nkzw/no-instanceof": "off",
    },
    overrides: [
      {
        // E2E tests read untyped API responses and assert on them directly; they do not ship.
        files: TEST_SUITE_FILES,
        rules: {
          "typescript/no-unsafe-type-assertion": "off",
          "typescript/no-unsafe-assignment": "off",
          "typescript/no-unsafe-member-access": "off",
          "typescript/no-unsafe-call": "off",
          "typescript/no-unsafe-return": "off",
          "typescript/no-unsafe-argument": "off",
          "quality/no-unsafe-dictionary-type": "off",
          "quality/no-chained-type-assertions": "off",
        },
      },
      {
        // Unit tests stay in one process, so the code they cover can't start one either; banning it
        // only in tests would let a test reach one through the code under test.
        files: ["apps/**", "packages/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [...CHILD_PROCESS_PATHS, ...KONVA_PATHS],
              patterns: PDFJS_LEGACY_PATTERNS,
            },
          ],
        },
      },
      // Konva draws the editor in the browser, the shared field and content renderers, and the PDF
      // backend, which gives it @graffiti/pdf-canvas to draw on instead of a browser canvas.
      ...Object.entries(PACKAGE_IMPORTS).map(([name, allowed]): OxlintOverride => ({
        files: [`packages/${name}/**`],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: ["shared", "client", "ui"].includes(name)
                ? CHILD_PROCESS_PATHS
                : [...CHILD_PROCESS_PATHS, ...KONVA_PATHS],
              patterns: [...PDFJS_LEGACY_PATTERNS, ...packageBoundary(name, allowed)],
            },
          ],
        },
      })),
      {
        // Its component tests compile the text and styles as the apps do.
        files: ["packages/ui/vitest.config.ts", "packages/ui/vitest.browser.config.ts"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: CHILD_PROCESS_PATHS,
              patterns: [
                ...PDFJS_LEGACY_PATTERNS,
                ...packageBoundary("ui", [...PACKAGE_IMPORTS.ui, "tooling"]),
              ],
            },
          ],
        },
      },
      {
        files: ["packages/server/src/konva/**", "packages/server/src/pdf/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: CHILD_PROCESS_PATHS,
              patterns: [
                ...PDFJS_LEGACY_PATTERNS,
                ...packageBoundary("server", PACKAGE_IMPORTS.server),
              ],
            },
          ],
        },
      },
      {
        files: ["apps/graffiti/pages/**", "apps/graffiti/src/client/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: CHILD_PROCESS_PATHS,
              patterns: PDFJS_LEGACY_PATTERNS,
            },
          ],
        },
      },
      {
        files: [
          "apps/graffiti/pages/**/*.tsx",
          "apps/graffiti/src/client/**",
          "apps/graffiti/src/shared/**",
          "apps/graffiti/src/tools/**",
        ],
        excludeFiles: TOOL_SERVER_FILES,
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: CHILD_PROCESS_PATHS,
              patterns: [
                ...PDFJS_LEGACY_PATTERNS,
                {
                  group: ["@graffiti/server/**"],
                  message:
                    "@graffiti/server runs only in the Worker. Put shared code in @graffiti/shared.",
                },
                SERVER_FILE_PATTERN,
              ],
            },
          ],
        },
      },
      {
        files: ["apps/graffiti/src/server/**", ...TOOL_SERVER_FILES],
        excludeFiles: VOID_ADAPTERS,
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [...CHILD_PROCESS_PATHS, ...KONVA_PATHS],
              patterns: [...PDFJS_LEGACY_PATTERNS, VOID_PATTERN],
            },
          ],
        },
      },
      {
        files: [
          "apps/graffiti/src/tools/esignature/pdf/*.server.ts",
          "apps/graffiti/src/tools/esignature/pdf/*.server.test.ts",
        ],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: CHILD_PROCESS_PATHS,
              patterns: [...PDFJS_LEGACY_PATTERNS, VOID_PATTERN],
            },
          ],
        },
      },
      // Packages stay below the app. Konva draws in the browser, in the shared field and content
      // renderers, and in the PDF backend, which gives it @graffiti/pdf-canvas to draw on.
      {
        // The browser viewer and what an upload draws and reads load the legacy pdf.js build on purpose: it
        // runs in older browsers that lack the newer JS features the modern build needs.
        files: [
          "apps/graffiti/src/tools/esignature/viewer/pdfjs.ts",
          "apps/graffiti/src/tools/files/read-upload.ts",
          "apps/graffiti/src/tools/files/draw-stored-pdf.ts",
        ],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [...CHILD_PROCESS_PATHS],
              patterns: [SERVER_FILE_PATTERN],
            },
          ],
        },
      },
      {
        // These unit tests rasterize a PDF with pdf.js and a Node canvas to check where things landed.
        // They run on Node under Vitest and are never bundled.
        files: [
          "apps/graffiti/src/tools/esignature/pdf/*.server.test.ts",
          "packages/server/src/pdf/*.test.ts",
          "packages/pdf-canvas/src/*.test.ts",
        ],
        rules: {
          "no-restricted-imports": [
            "error",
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
          "no-restricted-imports": ["error", { paths: CHILD_PROCESS_PATHS }],
        },
      },
      {
        // Unit tests run in one process: code under test takes its dependencies as parameters, and
        // anything that needs the running server or a browser is a Playwright test instead.
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: {
          "no-restricted-properties": [
            "error",
            ...["mock", "doMock", "unmock", "doUnmock", "importMock", "hoisted"].map(
              (property) => ({
                object: "vi",
                property,
                message: "No module mocking. Pass the dependency in instead.",
              }),
            ),
            {
              object: "vi",
              property: "resetModules",
              message:
                "Export a factory or a reset for module-level state instead of importing it again.",
            },
          ],
        },
      },
      {
        files: ["**/*.tsx"],
        rules: {
          // Async JSX handlers such as onClick={async () => ...} are an accepted pattern here.
          "typescript/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
        },
      },
      {
        // ctx.fill() here is CanvasRenderingContext2D#fill, which the rule mistakes for Array#fill.
        files: ["apps/graffiti/src/client/ui/signature-pad/signature-pad-draw.tsx"],
        rules: {
          "unicorn/no-array-fill-with-reference-type": "off",
        },
      },
      {
        // These re-export CommonJS packages whose named exports the rule cannot see.
        files: ["packages/shared/src/base64.ts"],
        rules: {
          "import-x/export": "off",
        },
      },
      {
        // Seeds, scripts and tests print to the terminal;
        // app code uses the logger.
        files: [
          "apps/graffiti/db/seed/**",
          "apps/graffiti/db/setup-estate.ts",
          "apps/graffiti/db/setup-worktree.ts",
          ...TEST_SUITE_FILES,
          "**/*.test.ts",
        ],
        rules: {
          "no-console": "off",
        },
      },
    ],
    // The app's types come from `pnpm run typegen`, so run that first on a fresh checkout.
    options: { typeCheck: true },
  },
});
