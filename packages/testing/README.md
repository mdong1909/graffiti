# @graffiti/testing

graffiti's shared test infrastructure: the unit-test setup and the Playwright suite. Unit tests themselves sit beside the code they test, in every package. Only tests, `vitest.config.ts` files and the database seed import it.

```json
"@graffiti/testing": "workspace:*"
```

## Entries

**`/config`**: `testConfig()` gives the settings every package's unit tests share. Use it in the package's `vitest.config.ts`:

```ts
import { testConfig } from "@graffiti/testing/config";
import { defineConfig, mergeConfig } from "vite-plus";

export default defineConfig(mergeConfig(testConfig(), { plugins: [] }));
```

It picks up `*.test.ts` and `*.test.tsx` beside the code they test, runs them in Node, passes a package that has no tests yet, and undoes `vi.stubGlobal`, `vi.stubEnv` and `vi.fn` mocks after each test.

**`/setup`**: makes `fetch` reject unless a test stubs it. `testConfig` already lists it in `setupFiles`.

**`/constants/*`**: the fields placed on each test PDF (alignment, field meta, overflow, field groups, content alignment). The Playwright specs and the app's seeds (`apps/graffiti/db/seed`) both read them.

## What's in here

- `e2e/`: the Playwright suite. `e2e/fixtures/` holds its helpers. Run it with `pnpm run test:e2e` at the root.
- `e2e/api/`: specs that never drive the page, only HTTP and fate calls. They run in the `api` project, which has more workers and no browser device. Sign in with `redirectPath: null` there: the dashboard load after sign-in is wasted.
- `constants/`, `visual-regression/` and `scripts/`: the test PDFs' field data, the PNG baselines `apps/graffiti/src/tools/esignature/pdf/drawn-fields.server.test.ts` compares sealed PDFs with, and the scripts that generate the test PDFs.

## Where things go

- A unit test sits beside its code as `x.test.ts`, never in a `__tests__` folder and never in this package. That includes tests that rasterize a PDF with pdf.js and `@napi-rs/canvas`.
- A component test sits beside its component as `X.test.tsx`. Check markup with `renderToStaticMarkup` when that's enough. For focus, events or updates, start the file with `// @vitest-environment happy-dom` and import `render`, `screen` and `fireEvent` from `testing-library.ts` in `packages/ui/src`, which draws inside the app's theme. `StatusDot.test.tsx` is the example. Test what a component does, not its exact styles.
- A helper that fakes or drives code sits beside that code as a plain export. Keep it in the test file until a second file needs it.
- Flows that need the real database, server or browser are Playwright tests in `e2e/`.
