<!--injected-by-void-v1.18.0-->

## Void

- This project uses [Void](https://void.cloud), a full-stack Vite framework for Cloudflare Workers with file-based API routing, server-rendered pages, and typed backend services.
- Use Void's CLI and typed APIs. Before working with Void, read the relevant Markdown docs in `node_modules/void/docs/`; start with `guide/quickstart.md` for setup and `reference/cli.md` for commands.

<!--/injected-by-void-->

# Agent guidelines for Graffiti

Graffiti is a document signing app on Void, and its UI follows gravity's design language. The product is `apps/graffiti`, `apps/design` is where new screens are tried, and both build on the `@graffiti/*` packages in `packages/`.

**Read the app's own rules first**, before you read or change its code: [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) or [`apps/design/AGENTS.md`](apps/design/AGENTS.md). [`ARCHITECTURE.md`](ARCHITECTURE.md) says how the pieces fit, and [`CODE_STYLE.md`](CODE_STYLE.md) has longer code examples.

## The rules that matter most

1. **Share it.** Before writing a component, hook, helper or type, search `packages/` and both apps for one that does the job, then use it or extend it. UI changes go in `packages/*` wherever they can ([Shared UI first](#shared-ui-first)).
2. **Put code in the lowest place it can run** ([Where files go](#where-files-go)).
3. **Never deploy, create cloud resources or set secrets without the owner's go-ahead** for that specific action. That covers `void deploy`, `void secret put`, `void secret sync`, `void db set-url`, `void db execute --remote`, `void email domain add` and `void domain add`. The owner gives standing approval for [eligible PR merges](#pull-requests) and the production deployment and migrations that CI runs on merge to `main`. This approval covers only that CI path.
4. **Always work on a separate branch and open a [pull request](#pull-requests).** Never commit or push directly to `main`. See the PR through to the merge, except one that ports changes from gravity, which the owner merges ([Porting from gravity](#porting-from-gravity)).

## Where files go

The layout follows gravity's: a package for each place code runs, and a folder for each tool in the app. Take the first row that fits:

| What you're adding                                               | Where                                                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A type, Zod schema, constant or pure function that runs anywhere | `packages/shared/src`                                                           |
| A hook or browser helper that renders nothing                    | `packages/client/src`                                                           |
| A component that can take what it needs as props                 | `packages/ui/src`                                                               |
| A chart                                                          | `packages/charts/src`                                                           |
| The frame around pages: header, sidebar, tab bar, page layouts   | `packages/shell/src`                                                            |
| Worker code that doesn't touch the tables                        | `packages/server/src`                                                           |
| An email template                                                | `packages/email`                                                                |
| Code only one tool needs, browser and Worker together            | `apps/graffiti/src/tools/<tool>`, Worker-only files ending `.server.ts`         |
| Browser code the app or several tools need                       | `apps/graffiti/src/client/<area>`                                               |
| Worker code or queries the app or several tools need             | `apps/graffiti/src/server/<area>`                                               |
| App code used on both sides, by the app or several tools         | `apps/graffiti/src/shared`                                                      |
| A sketch of a new screen, or the design app's copy of one        | `apps/design/src/sketches/<tool>`                                               |
| A user flow, photographed on desktop and phone for comments      | Follow [`.agents/skills/user-flow/SKILL.md`](.agents/skills/user-flow/SKILL.md) |
| A demo of a shared component                                     | `apps/design/src/reference/sections`, shown at `/ui`                            |
| A unit test                                                      | Beside the code it tests, as `x.test.ts`                                        |
| A browser test of a component                                    | Beside the component, as `x.browser.test.tsx`                                   |
| A Playwright test                                                | `packages/testing/e2e`                                                          |
| A plan                                                           | `.agents/plans/0000_name.md`, with the next number                              |

[`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md#where-things-go) has the rest of the app: pages, routes, tables, jobs, crons and environment keys.

**An area can span packages**, with a folder of the same name in each, as in gravity. People, for example, are in `packages/shared/src/people` (types and pure functions), `packages/client/src/people` (hooks and stores) and `packages/ui/src/people` (components). A tool splits the same way: signing's recipient avatars are `OverlapStack` and `people/RecipientAvatar` from `packages/ui`, and the views, queries and actions that put them on a document stay in `apps/graffiti/src/tools/esignature`.

### Import rules

- Each package imports only the ones below it. `PACKAGE_IMPORTS` in `vite.config.ts` is the list, and lint enforces it.
- Packages never import `void/*` or the app. Server code in the app (`apps/graffiti/src/server` and the `.server.ts` files in `apps/graffiti/src/tools`) imports `void/*` only in the adapters listed in `VOID_ADAPTERS` (`vite.config.ts`); `apps/graffiti/src/server/setup.ts` hands the rest the real implementations.
- Browser code imports a `.server.ts` file only for its types; lint enforces it.
- Inside `apps/graffiti/src/server`, `apps/graffiti/db` and a tool's `.server.ts` files, import by relative path, never `~/` or `@db/`: `fate generate` loads that code without the app's aliases.

## Shared UI first

- **Change the base component, not the one place you noticed it.** When a screen needs a new look, state or option, add it to the component in `packages/ui` (or `charts` or `shell`) so every section can use it. A change to how a Mantine control looks everywhere goes in the theme (`packages/ui/src/theme/`).
- **Keep shared components free of the app.** They take data, labels and actions as props, never a query or a tool's types. Name props for what they do (`tone`, `size`), not for the screen that asked.
- **Leave in the app only what needs the app**: a tool's own views in its folder, and components that several tools share but that depend on app code in `apps/graffiti/src/client/ui`.
- **When a second place needs something, move it to a package**, and move the existing copies onto it in the same PR.
- **Check who else uses a component before changing it**, and look at those screens too. Add a prop when they should stay as they are.
- **Design mirrors the app.** Each page in `apps/design` shows by default what the app has now, with new ideas beside it as alternatives the owner picks from, in a separate group for each question. A PR that changes a mirrored screen updates the mirror. Once the picked sketch is built it becomes the mirror and stays, and that question's other alternatives are deleted ([`apps/design/AGENTS.md`](apps/design/AGENTS.md#from-sketch-to-app)).
- **Keep `/ui` current.** A shared component that's added or changed gets its demo in `apps/design/src/reference/sections` updated in the same PR. A new file in `packages/ui/src` also needs a line in the package's `exports`.

## Commands

- `pnpm run dx` - Install, start the Docker Postgres (`pnpm run dx:up`, port 54320) and seed it (`pnpm run db:seed`). `pnpm run d` does that and then starts the dev server
- `pnpm run db:seed` - Reset the local database, apply the migrations and seed it (`void db seed` in `apps/graffiti`). When you add a feature, or a state something can be in, add it to the demo data in `apps/graffiti/db/seed/demo/story.ts`, which calls the app's own functions. E2E tests run without the demo data
- `pnpm run setup:worktree` - Run once in a new git worktree, after `pnpm install`: creates its own local database and writes `apps/graffiti/.env` with it, a free port and test values. Never copy the main checkout's `.env` or point a worktree at its database: `void db seed` wipes whatever `.env` names. `pnpm run db:seed` and the E2E suite refuse to run when it does, but `void db seed` run directly does not check
- `pnpm run setup:estate` - Create the estate and its first admin in an empty database (`README.md` has the options, and the `/setup` page that does the same). The seed already does it
- `pnpm run dev` (or `vp dev` inside `apps/graffiti`) - Start the Void dev server
- `pnpm run check:fix` - Format, auto-fix lint issues and type-check both apps and every package (`vp check --fix`, then `pnpm run typecheck`, because `vp check` leaves out type errors in files lint ignores). Use this to verify changes locally: it reports every remaining format, lint and type error in one run
- `pnpm run dev:design` - Start the design app on port 3001; it needs no database
- `pnpm run check` - The same check without fixing anything (what CI runs)
- `pnpm run typegen` - Generate the Void and fate types the check reads. Run it on a fresh checkout and after changing routes, pages, the schema or fate types
- `pnpm run format` - Format code with Oxfmt (`vp fmt`)
- `pnpm run knip` - Find unused files, exports and dependencies (CI runs it). Run `pnpm run typegen` first on a fresh checkout, or knip cannot resolve the app's `~/*` alias
- `pnpm test` - Run every package's unit tests (Vitest). A package whose files haven't changed since its tests last passed replays that result; `pnpm exec vp run --dry-run --json -r --cache test` says why one would run again. Vitest's `agent` reporter prints only failures and the totals
- `vp test run --since-last-run` - Inside one package or app, run only the tests your edits since the last run affect, plus any that failed. Use it after each edit, and `pnpm test` before you finish: it misses files no test has loaded yet. `vp test run` runs all of that package's tests
- `pnpm run test:browser` - Run the browser tests (`x.browser.test.tsx`), which draw components in headless Chromium without a server or database. Inside `packages/ui` or `apps/graffiti`, `vp test run --config vitest.browser.config.ts <file>` runs one. It needs Chromium once: `pnpm exec playwright install chromium`
- `pnpm run typecheck` - Type-check only, regenerating the app's types first. `pnpm run check:fix` already covers it
- `pnpm run build` - Build all packages (`vp build` in the app)
- `pnpm run test:e2e` - Run all E2E tests with Playwright. With the Docker Postgres up (`pnpm run dx:up`), it resets and seeds the database with `void db seed`, then starts `vp dev` on port 3000 (`E2E_PORT` in a worktree's `.env`). A dev server already running on that port is reused as it is
- `CI=true pnpm run dev:e2e` - Keep the E2E server up, in the background, while you work on specs. A spec then takes about 4 seconds instead of 20 or more, because it skips the reset, the seed and the server's start. Code changes reload; stop it and start it again after a migration or a change to the seed, and stop it when you finish
- `CI=true pnpm --filter @graffiti/testing run test:dev e2e/path/to/file.spec.ts` - Run a single E2E spec
- `pnpm --filter @graffiti/testing run test-ui:dev` - Run E2E tests with the Playwright UI

**Important:** Do not run `pnpm run build` to verify changes unless explicitly asked. Builds take a long time (~2 minutes). Use `pnpm run check:fix` instead.

**Important:** Always set `CI=true` when running Playwright. Without it the browser runs headfully.

**Important:** Don't loop or sleep to wait for a command you started. Run it in the foreground with a long enough timeout, or in the background and carry on until you're told it has finished.

**Important:** ImageMagick and Python's PIL aren't installed. Put screenshots side by side with `ffmpeg` and its `hstack` filter.

## Working with Void

- Read the Void docs in `node_modules/void/docs/` before working with Void: the guide for the feature you touch (`guide/database.md`, `guide/auth.md`, `guide/storage.md`, `guide/workflows.md`, ...) and `reference/cli.md` for commands. They match the installed version; what you remember of Void may not.
- Tag a hack around a missing Void feature with a `// VOID-WORKAROUND(<slug>): <what replaces it>` comment. "Upgrade void" means: upgrade, search the repo for those tags, and remove each one the new version makes unnecessary.

## Commits

- Always use Conventional Commits for commit messages and for PR titles, because PRs are merged with the PR title as the commit subject: `type(scope): imperative summary` (`feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `perf`, `build`, `ci`)
- Keep the subject under 72 characters, lowercase after the colon, with no trailing period
- Mark breaking changes with `!` after the type or scope, or a `BREAKING CHANGE:` footer
- The pre-commit hook (`.vite-hooks/pre-commit`, installed by `pnpm install`) runs `vp staged`, which runs `vp check --fix --continue-on-error` on the staged files, so type errors in them block the commit

## Pull requests

1. Before editing, create a separate branch from the latest `origin/main` for each task. Reuse the task branch and PR for follow-ups.
2. Run `pnpm run check:fix` and the tests for what you changed, then push the branch and open a PR against `main`.
3. Turn on Auto-fix for the PR as soon as it's open, without asking, where the client has it (the Claude desktop app does). It's on by default for every PR.
4. Fix what CI and Codex find, and push. Reply to a finding you don't fix with the reason, and resolve it.
5. Codex reviews a PR when it opens, not on later pushes. After pushing, comment `@codex review` on the PR, without asking, and repeat steps 4 and 5 until its review of the latest commit finds nothing.
6. **Automatically squash-merge a green PR without asking for another confirmation.** The owner authorizes this for Graffiti PRs you are working on unless the owner asks you to hold or the PR [ports changes from gravity](#porting-from-gravity). A PR is green when it is up to date with `main`, all pre-merge CI checks have passed, Codex has completed its review of the same head commit and no findings remain open. If `main` advances, merge it into the branch, push, request a new review and recheck all conditions.
7. Merge with a plain `gh pr merge --squash --match-head-commit <sha>`. If GitHub refuses, tell the owner why; never use `--admin` or change the repository's rules to get past it. Don't use GitHub's auto-merge or a merge queue, which don't wait for Codex.
8. Verify that the production CI run for the resulting merge commit succeeds. Report a failed deployment separately from the merge.

## Porting from gravity

The owner must review the comparisons in step 3 before the PR is ready, even when CI and Codex are clear.

1. Read [`.agents/gravity-declined.md`](.agents/gravity-declined.md) first. Leave out everything on it, and don't propose it again.
2. Check for conflicts, with `main` and with what Graffiti has changed on purpose in the same files, and say what you found.
3. Show the owner every place the real app (`apps/graffiti`) changes: before and after screenshots side by side, on desktop and phone, each with a line saying what changed. Compare all its screens, not only the ones you expect to change, and fix what the port broke before showing them.
4. When the owner disagrees with a change, take it out of the port and add it to `.agents/gravity-declined.md` in the same PR.
5. Share the updated comparisons and leave the PR open for the owner to merge.

## Code style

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

## Errors and validation

- Use custom AppError class when throwing errors
- When catching errors on the frontend use `const error = AppError.parse(error)` to get the error code
- Use early returns and guard clauses
- Use Zod for form validation and react-hook-form for forms
- Use error boundaries for unexpected errors

## UI and styling

- The UI is Graffiti's design language: Mantine 9 (`@mantine/core`) under the theme in `packages/ui/src/theme/`, with its components in `packages/ui/src` (`@graffiti/ui/Dialog`) and the app's frame and page layouts in `packages/shell`. There is no Tailwind. The design app (`apps/design`) shows every component at `/ui`: look there before building one
- Build screens from those components, Mantine's own controls (`Button`, `TextInput`, `Select`, `Menu`, ...) and its layout and type components (`Stack`, `Group`, `Text`, `Title`, ...) with their style props. Anything else goes in a CSS Module beside the component (`x.module.css`), never inline `style` for static styling
- CSS layers, lowest first: `reset, words, mantine, ui, app` (`apps/graffiti/src/app.css`). The app's modules go in `@layer app`, so they beat Mantine's styles. `packages/ui` and `packages/shell` modules have no layer and beat the app's, so change one of those components through its props, not a class
- **There are two page widths**, as in gravity: `narrow` (720px) for what's read down, such as rows, text and forms, and `wide` (1140px) for tiles, tables, a map and anything with a side column. The numbers are in `packages/shell/src/layouts/pageWidth.ts` and only its layouts read them, so a page picks a layout and never sets a width of its own. A list beside its open item, as in Issues, fills the window (`width="full"`). `page-widths.test.ts` finds a page that sets its own
- Mobile-first: write the base rule for small screens and add `@media (min-width: …)` for larger ones. Dark mode is `[data-mantine-color-scheme='dark']` or `light-dark()`
- Put on/off states in `data-*` attributes styled by the module, not in conditional class names
- Foundations: `Notice` for a note in a page or dialog (tone `info`, `warning`, `danger`, `positive`, `neutral`), `EmptyNote` when a list or section has nothing, the `Skeletons` set for content still loading (drawn at its real size), and `Mark` for a tinted icon that says what something is. Keep spinners for an action running (a submit, an upload), never for content loading
- Settings and admin pages are made of sections: `SettingsHeader` for the page title, then `<Sections>` of `<Section title="…">` (a quiet sentence-case heading). Rows that offer an action are `SettingsRow`s in a `<Section card>`; a switch, checkbox or short select in a form is a `FormRow` (label left, control right) in a `<Section card>`; text fields keep their label above them
- A form that fills a page is built from `packages/ui/src/forms` (`/ui/form-parts`): `FieldGroup`s in sections with a `FormBar` last, `FormSteps` for one question at a time, `EntryList` for repeated entries, `RecordRow` for a record that is mostly read. Money, phone, date range, duration, counted note and file fields are there too (`/ui/form-fields`)
- A table is built from `packages/ui/src/tables` (`/ui/tables`): `DataTable` for a list to sort, pick from and page through, `GroupedTable` for subtotals, `EntryGrid` for many numbers typed at once, `DayGrid` for attendance, and `RowDetails` for the row that's open. Show values with the cells in `/ui/table-cells` (`MoneyCell`, `DeadlineCell`, `NoValue`, ...), and format money with `formatMoney`
- Forms are react-hook-form `Controller`s around Mantine inputs (`error={fieldState.error?.message}`), with `<Fieldset variant="unstyled" disabled={isSubmitting}>` while loading
- Icons come from Phosphor (`@phosphor-icons/react`), imported by their `…Icon` names (`HouseIcon`, not `House`), with these rules:
  - Sizes: 16px in rows and buttons, 14px in menus and small buttons, 18px for icon-only buttons
  - Weights: regular by default; `bold` at 12px; `fill` for a state that's on (a picked choice, a toggle that's on, a status glyph in its colour); `duotone` only for large empty or error icons and the active entry in a list of places. Never `thin` or `light`: the app's build leaves them out and draws `regular` instead

## Data (fate)

- Pages read and write data through fate (`apps/graffiti/src/server/fate`, served at `/fate`). Follow `.agents/skills/fate/SKILL.md` and the "Data through fate" section of `apps/graffiti/AGENTS.md`
- Add a route under `apps/graffiti/routes` only for what fate cannot carry: files and images, uploads, OAuth callbacks, cron triggers and the public API
- Give every fate type and mutation a rule in `apps/graffiti/src/server/fate/policy.ts`; a test fails without one. Its `byIds` or `resolve` calls a server function, which checks the same permission for the record's team
- Check a named permission (`packages/shared/src/constants/permissions.ts`), never a role name
- Mutation input schemas are `Z[Name]InputSchema` in the area's mutations file (`mutations.ts`, or `mutations.server.ts` in a tool); mutation names are `<type>.<verb>` (`team.create`, `team.update`, `team.delete`)

## Text and pages

- The app is English-only: write UI text as plain strings and JSX text, with no translation layer
- Format dates with `formatDate` from `@graffiti/shared/utils/format-date.ts` (en-US). A component passes it `useTimeClock().timeZone` (`@graffiti/ui/TimeProvider`), the viewer's zone, which the server knows from a cookie, so a date is the same before and after the page loads. A day with no time is formatted in `UTC`
- A page's loader lives in the `.server.ts` file beside it and returns its data directly; the page takes `Props = InferProps<typeof loader>`. Void keeps dates, bigints, maps and sets across SSR and navigation, so no serialisation helper is needed. [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) has the rest

## Testing

Unit tests run with `vp test` (Vitest, Node environment). They sit beside the code as `x.test.ts`, never in a `__tests__` folder and never under `pages/` or `routes/`. Each package's and app's `vitest.config.ts` uses `testConfig()` from `@graffiti/testing/config`. Run them all with `pnpm test` at the root.

- **Plain Node by default.** Test the logic a component uses, pulled out into plain functions, and check markup with `renderToStaticMarkup` when a component needs no live DOM
- **Fast.** A test runs in milliseconds, so people run them as they work. One that takes seconds is usually waiting on something or testing through too much: fix that first
- **Nothing outside the process.** No child processes, network or external database. `packages/testing/setup.ts` (set by `testConfig`) makes `fetch` reject unless a test stubs it, and lint bans `node:child_process` in all app and package code, not only tests
- **Files share a worker's modules.** `testConfig()` sets `isolate: false`, so a module is evaluated once for all the test files in a worker. A test can't count on fresh module state or on running before another file; `vp test doctor` checks that in a shuffled order
- **Postgres in the process.** Code that queries the database is tested against PGlite: `createTestDb()` (`apps/graffiti/db/testing/test-db.ts`) in `beforeAll` points `db` at a fresh, migrated database, loaded from a snapshot that `test-db-snapshot.ts` makes again when a migration changes, and each test seeds its own rows. `callFateAs(userId, operation)` runs one operation through the app's fate server as that user, `callRouteAs(userId, route, path)` sends a request to a handler from `routes/`, behind the same-site check and its rate limit, `openPageAs(userId, path)` answers with a page's loader data or redirect, `callAuth(path, request)` sends a request to Better Auth, and `runJobsInProcess()` runs the jobs it triggers and keeps their emails. Uploads need `keepFilesInMemory()`, and signing a document through to its sealed PDF needs `sealInProcess()`. It has one connection, so a test about racing writes is a Playwright test
- **Browser mode for what only a browser can show.** Focus, dragging, scrolling, layout and anything drawn on a canvas is tested in `x.browser.test.tsx`, which runs in Chromium (`browserTestConfig()` from `@graffiti/testing/browser-config`). Draw with `renderInBrowser` (`@graffiti/ui/browser-testing`), find things with `page` from `vite-plus/test/browser`, and drag with `mouse` (`@graffiti/testing/mouse`). `drawEditor()` and `drawSigningPage()` (`apps/graffiti/src/tools/esignature/testing`) draw the whole editor and signing page with saves kept in memory. A screen that reads through fate gets `createAnsweredFate()` (`apps/graffiti/src/client/fate/answer-fate.ts`), the app's own client with the test's answers in place of the server, and `PageWithoutServer` around it; `drawFilesPage()` is an example, and `FramedPage` (`apps/graffiti/src/client/layouts/testing`) adds the header, sidebar and phone tabs. Don't import a `.server.ts` file except for its types
- **Playwright for what crosses the server.** Keep one Playwright test that a flow really saves, and test its variations in browser mode. Use Playwright too for sign-in, navigation, touch, and several people at once
- **No module mocking.** `vi.mock`, `vi.doMock` and `vi.hoisted` are banned by lint. Make code testable by design instead: keep the logic pure and the side effects at the edges, and have code that needs a lookup, `fetch` or storage take it as a parameter (or a factory argument) that the real caller fills in. Pass `now` in rather than reading the clock deep inside logic
- **Stubbing globals is fine when nothing else will do** (`vi.stubGlobal`, fake timers). Globals unstub after each test. Don't use `vi.resetModules()` and a fresh import to reset state kept at module level; export a factory or a reset instead
- **Expected values are written in the test**, inline. Build fixtures with small helpers in the test file, and keep a real sample in a file beside it when it's too large to write by hand
- **Style:** one `describe` per function, and each `it` is a sentence about behaviour ("keeps paragraphs apart and drops empty ones"). One idea per `it`
- **What needs tests:** anything that parses outside input (uploaded PDFs, CSVs, API requests), anything persisted (stored schemas and how defaults merge into them), security boundaries (permissions, token checks, sanitising), and every bug fix, as a regression test
- **Cover the adversarial path** as well as the happy one: wrong user, wrong team, expired token, missing permission, malformed input
- **Few tests, each high value.** One test per behaviour, not one per line of code. Every assertion must be able to fail: never write `expect(true).toBe(true)`, assert on a value you just hard-coded, or assert only that a function "was called". A test that only confirms the code runs without throwing is not a test. Don't test trivial code (getters, pass-through wrappers, type-only changes)
- **Shared helpers** go beside the code they fake or drive, as plain exported functions, not in a test-utilities folder. Keep a helper in its test file until a second file needs it
- **Unit tests are colocated; the rest lives in `packages/testing`:** the shared Vitest setup and the Playwright suite (`e2e/`, with its fixtures, `constants/` and `visual-regression/` baselines). A unit test that draws a PDF with pdf.js and a Node canvas still sits beside the code it checks (`apps/graffiti/src/tools/esignature/pdf/drawn-fields.server.test.ts`, which compares whole pages with the baselines). Anything that needs the running server (cookies, the Worker's own storage and runtime, racing writes) or a browser is a Playwright test in `packages/testing/e2e`

## Comments

- Default to no comment. Clear naming and small functions should make the code readable on its own
- A comment must explain something the code cannot: the why, a constraint, a non-obvious consequence, a trap for the next person
- Never narrate what the next line does (`// loop over the users`, `// return the result`)
- Never leave section-header comments, TODO notes for work you are doing now, or commented-out code
- JSDoc on exported functions only when the signature alone is not enough

Good comment, from `apps/graffiti/src/server/rate-limit/rate-limits.ts`:

```ts
// The token in the link is the only credential for accepting or declining a team invite, signed in or not,
// so one limit covers both and keeps guessing slow.
export const teamInviteTokenRateLimit = createRateLimit({
  action: "team.invite-token",
  max: 10,
  window: "15m",
});
```

It states the reason for the tight limit and why one limit covers both. That is not recoverable from the code.

## Communication

- Lead with the answer or the action. No preamble ("I'll now...", "Great question"), no closing pleasantries
- Keep responses short. Say what changed, where, and what to do next. Skip recaps of work the reader just watched happen
- Number multi-step instructions; one bounded action per step
- Finish the task at hand before raising a tangent. Raise it once, at the end, as a separate question
- For errors, state cause and fix plainly. No "uh oh", no hedging that carries no information
