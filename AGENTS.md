# Agent Guidelines for Graffiti

## Build/Test/Lint Commands

- `pnpm run build` - Build all packages
- `pnpm run lint` - Check formatting and lint with Vite+ (`vp check`)
- `pnpm run lint:fix` - Format and auto-fix lint issues (`vp check --fix`)
- `pnpm run test:e2e` - Run E2E tests with Playwright
- `CI=true pnpm --filter @graffiti/app-tests run test:dev e2e/path/to/file.spec.ts` - Run a single E2E test against a running dev server
- `pnpm --filter @graffiti/app-tests run test-ui:dev` - Run E2E tests with UI
- `pnpm run format` - Format code with Oxfmt (`vp fmt`)
- `pnpm run dev` - Start development server for the React Router app (`apps/graffiti`)

**Important:** Do not run `pnpm run build` to verify changes unless explicitly asked. Builds take a long time (~2 minutes). Use `pnpm --filter graffiti run typecheck` for the app (it runs `react-router typegen` first) or `pnpm exec tsrs --noEmit` inside other packages.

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

## TRPC Routes

- Each route in own file: `routers/teams/create-team.ts`
- Associated types file: `routers/teams/create-team.types.ts`
- Request/response schemas: `Z[RouteName]RequestSchema`, `Z[RouteName]ResponseSchema`
- Only use GET and POST methods in OpenAPI meta
- Deconstruct input argument on its own line
- Prefer route names such as get/getMany/find/create/update/delete
- "create" routes request schema should have the ID and data in the top level
- "update" routes request schema should have the ID in the top level and the data in a nested "data" object

## Text & React Router

- The app is English-only: write UI text as plain strings and JSX text, with no translation layer
- Format dates with `formatDate` from `@graffiti/lib/utils/format-date` (en-US)
- Use `(params: Route.Params)` and `(loaderData: Route.LoaderData)` for routes
- Directly return data from loaders, don't use `json()`
- Use `superLoaderJson` when sending complex data through loaders such as dates or bigints

## Testing

- Write few tests, each high value. One test per behaviour, not one per line of code
- Cover the happy path and the adversarial path: wrong user, wrong team, expired token, missing permission, malformed input
- Never mock. If a test would need a mock, write a Playwright E2E test in `packages/app-tests` against the real database and server instead
- Vitest (`packages/lib`, `packages/signing`) is only for pure functions with no I/O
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
