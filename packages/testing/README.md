# @graffiti/testing

Shared setup for unit tests. Only tests and `vitest.config.ts` files import it.

```json
"@graffiti/testing": "workspace:*"
```

## Entries

**`/config`**: `testConfig()` gives the settings every package's unit tests share. Use it in the package's `vitest.config.ts`:

```ts
import { testConfig } from '@graffiti/testing/config';
import { defineConfig, mergeConfig } from 'vite-plus';

export default defineConfig(mergeConfig(testConfig(), { plugins: [] }));
```

It picks up `*.test.ts` and `*.test.tsx` beside the code they test, runs them in Node, passes a package that has no tests yet, and undoes `vi.stubGlobal`, `vi.stubEnv` and `vi.fn` mocks after each test.

**`/setup`**: makes `fetch` reject unless a test stubs it. `testConfig` already lists it in `setupFiles`.

## Where things go

- A test sits beside its code as `x.test.ts`, never in a `__tests__` folder.
- A helper that fakes or drives code sits beside that code as a plain export. Keep it in the test file until a second file needs it.
- A fake shared across packages (an in-memory store, a failing client) goes here.
- Flows that need the real database, server or browser are Playwright tests in `packages/app-tests`.
