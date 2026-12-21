<!--injected-by-void-v1.18.0-->

## Void

- This project uses [Void](https://void.cloud), a full-stack Vite framework for Cloudflare Workers with file-based API routing, server-rendered pages, and typed backend services.
- Use Void's CLI and typed APIs. Before working with Void, read the relevant Markdown docs in `node_modules/void/docs/`; start with `guide/quickstart.md` for setup and `reference/cli.md` for commands.

<!--/injected-by-void-->

# Agent Guidelines for Graffiti

The app lives in `apps/graffiti`; read [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) before working there, and [`ARCHITECTURE.md`](ARCHITECTURE.md) for how the pieces fit.

## Working with Void

- Read the Void docs in `node_modules/void/docs/` before working with Void: the guide for the feature you touch (`guide/database.md`, `guide/auth.md`, `guide/storage.md`, `guide/workflows.md`, ...) and `reference/cli.md` for commands. They match the installed version; what you remember of Void may not.
- Never deploy, create cloud resources or set secrets without the owner's go-ahead for that specific action. That covers `void deploy`, `void secret put`, `void secret sync`, `void db set-url`, `void db execute --remote`, `void email domain add` and `void domain add`.
- Packages under `packages/*` never import `void/*`. The app hands them the real implementations in `apps/graffiti/src/server/setup.ts`.
- Tag a hack around a missing Void feature with a `// VOID-WORKAROUND(<slug>): <what replaces it>` comment. "Upgrade void" means: upgrade, search the repo for those tags, and remove each one the new version makes unnecessary.

## Build/Test/Lint Commands

- `pnpm run dx` - Install, start the Docker Postgres (`pnpm run dx:up`, port 54320) and seed it (`pnpm run db:seed`). `pnpm run d` does that and then starts the dev server
- `pnpm run db:seed` - Reset the local database, apply the migrations and seed it (`void db seed` in `apps/graffiti`)
- `pnpm run dev` (or `vp dev` inside `apps/graffiti`) - Start the Void dev server
- `pnpm run lint` (or `vp check`) - Check formatting and lint with Vite+. On a fresh checkout run `pnpm run typegen` first: type-aware lint reads the generated route types
- `pnpm run lint:fix` (or `vp check --fix`) - Format and auto-fix lint issues
- `pnpm run format` - Format code with Oxfmt (`vp fmt`)
- `pnpm run knip` - Find unused files, exports and dependencies (CI runs it). Run `pnpm run typegen` first on a fresh checkout, or knip cannot resolve the app's `~/*` alias
- `pnpm test` - Run every package's unit tests (Vitest). Inside one package or app, `vp test run` runs only its tests
- `pnpm run typecheck` - Type-check the app and every package (what CI runs)
- `pnpm run build` - Build all packages (`vp build` in the app)
- `pnpm run test:e2e` - Run all E2E tests with Playwright. With the Docker Postgres up (`pnpm run dx:up`), it resets and seeds the database with `void db seed`, then starts `vp dev` on port 3000. A dev server already running on port 3000 is reused as it is
- `CI=true pnpm --filter @graffiti/app-tests run test:dev e2e/path/to/file.spec.ts` - Run a single E2E spec
- `pnpm --filter @graffiti/app-tests run test-ui:dev` - Run E2E tests with the Playwright UI

**Important:** Do not run `pnpm run build` to verify changes unless explicitly asked. Builds take a long time (~2 minutes). Use `pnpm --filter graffiti run typecheck` for the app (it runs `void prepare` first) or `pnpm exec tsrs --noEmit` inside other packages.

**Important:** Always set `CI=true` when running Playwright. Without it the browser runs headfully.

## Code Style Guidelines

- Use TypeScript for all code; prefer `type` over `interface`
- Use functional components with `const Component = () => {}`
- Never use classes; prefer functional/declarative patterns
- Use descriptive variable names with auxiliary verbs (isLoading, hasError)
- Directory names: lowercase with dashes (auth-wizard)
- Use named exports for components
- Never use 1-line if statements
- Never collapse objects in Drizzle queries onto one line. Put each property on its own line, including nested `where`, `with`, `columns`, `orderBy` and `values`/`set` objects (write `where: eq(users.id, userId)` inside the object across three lines, not one)
- Apply the same to Zod schemas: spread `z.object()` shapes and `.pick()` / `.omit()` / `.extend()` objects one property per line. Single-key validator options like `.min(1, { message })` and short arrays like `z.enum([...])` can stay inline
- Structure files: exported component, subcomponents, helpers, static content, types

## Commits & Pull Requests

- Always use Conventional Commits for commit messages and for PR titles, because PRs are merged with the PR title as the commit subject: `type(scope): imperative summary` (`feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `perf`, `build`, `ci`)
- Keep the subject under 72 characters, lowercase after the colon, with no trailing period
- Mark breaking changes with `!` after the type or scope, or a `BREAKING CHANGE:` footer
- The pre-commit hook (`.vite-hooks/pre-commit`, installed by `pnpm install`) runs `vp staged`, which runs `vp check --fix` on the staged files

## Error Handling & Validation

- Use custom AppError class when throwing errors
- When catching errors on the frontend use `const error = AppError.parse(error)` to get the error code
- Use early returns and guard clauses
- Use Zod for form validation and react-hook-form for forms
- Use error boundaries for unexpected errors

## UI & Styling

- Use Shadcn UI, Radix, and Tailwind CSS with mobile-first approach
- Use `<Form>` `<FormItem>` elements with fieldset having `:disabled` attribute when loading
- Use Lucide icons with longhand names (HomeIcon vs Home)

## Data (fate)

- Pages read and write data through fate (`apps/graffiti/src/server/fate`, served at `/fate`). Follow `.agents/skills/fate/SKILL.md` and the "Data through fate" section of `apps/graffiti/AGENTS.md`
- Add a route under `apps/graffiti/routes` only for what fate cannot carry: files and images, uploads, OAuth and webhook callbacks, cron triggers and the public API
- A fate type's `byIds` and each mutation call the same `packages/lib` function tRPC called and keep its inline checks as they are. There is no fate access layer yet
- Mutation input schemas are `Z[Name]InputSchema` in the area's `mutations.ts`; mutation names are `<type>.<verb>` (`webhook.create`, `webhook.edit`, `webhook.delete`)
- Areas not moved yet stay in tRPC (`packages/trpc/server/<area>-router/`); delete a procedure and its client calls in the change that moves it

## Text & Pages

- The app is English-only: write UI text as plain strings and JSX text, with no translation layer
- Format dates with `formatDate` from `@graffiti/lib/utils/format-date` (en-US)
- A page's loader lives in the `.server.ts` file beside it and returns its data directly; the page takes `Props = InferProps<typeof loader>`. Void keeps dates, bigints, maps and sets across SSR and navigation, so no serialisation helper is needed. [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) has the rest

## Testing

- Write few tests, each high value. One test per behaviour, not one per line of code
- Cover the happy path and the adversarial path: wrong user, wrong team, expired token, missing permission, malformed input
- Unit tests (Vitest) sit beside their code as `x.test.ts`, never in a `__tests__` folder. Each package's and app's `vitest.config.ts` uses `testConfig()` from `@graffiti/testing/config`. Run them all with `pnpm test` at the root
- Unit tests stay in one process: no network (`fetch` rejects unless a test stubs it), database, child processes or files written. Lint bans `node:child_process` in all app and package code, not only tests. Pass `now` in rather than reading the clock deep in the logic
- A test runs in milliseconds. One that takes seconds is usually waiting on something or testing through too much; fix that first
- Test components through the plain functions they use. Check markup with `renderToStaticMarkup` when the component needs no live DOM
- No module mocking: lint bans `vi.mock`, `vi.doMock` and `vi.hoisted`. Make code testable by taking its side effects (a lookup, a fetch, a store) as a parameter the real caller fills in; a test may pass a `vi.fn()` there
- Stub a global only when nothing else will do (`vi.stubGlobal`, fake timers); globals unstub after each test. Lint bans `vi.resetModules()`: export a factory or a reset for module-level state instead
- Write expected values inline in the test, with no snapshot files. Build fixtures with small helpers in the test file; keep a real sample in a file beside it only when it is too large to write by hand
- One `describe` per function. Each `it` is a sentence about behaviour ("keeps paragraphs apart and drops empty ones"), one idea per `it`
- What needs tests: anything that parses outside input (uploaded PDFs, CSVs, webhook payloads, API requests), anything persisted (stored schemas and how defaults merge into them), security boundaries (permissions, token checks, sanitising), and every bug fix, as a regression test
- Anything that needs the real database, server or browser is a Playwright E2E test in `packages/app-tests`
- A fake used by more than one package goes in `packages/testing`; otherwise keep helpers beside the code they fake, or in the test file until a second file needs them
- Every assertion must be able to fail. Never write `expect(true).toBe(true)`, assert on a value you just hard-coded, or assert only that a function "was called"
- A test that only confirms the code runs without throwing is not a test; delete it
- Do not add tests for trivial code (getters, pass-through wrappers, type-only changes)

## Comments

- Default to no comment. Clear naming and small functions should make the code readable on its own
- A comment must explain something the code cannot: the why, a constraint, a non-obvious consequence, a trap for the next person
- Never narrate what the next line does (`// loop over the users`, `// return the result`)
- Never leave section-header comments, TODO notes for work you are doing now, or commented-out code
- JSDoc on exported functions only when the signature alone is not enough

Good comment, from `packages/lib/server-only/rate-limit/rate-limits.ts`:

```ts
// Each request makes the sender's webhook deliver a code, which usually costs them an SMS.
export const requestExternal2FACodeRateLimit = createRateLimit({
  action: 'auth.request-external-2fa-code',
  max: 5,
  globalMax: 20,
  window: '15m',
});
```

It states the cost behind the tight limit. That is not recoverable from the code.

## Communication

- Lead with the answer or the action. No preamble ("I'll now...", "Great question"), no closing pleasantries
- Keep responses short. Say what changed, where, and what to do next. Skip recaps of work the reader just watched happen
- Number multi-step instructions; one bounded action per step
- Finish the task at hand before raising a tangent. Raise it once, at the end, as a separate question
- For errors, state cause and fix plainly. No "uh oh", no hedging that carries no information
