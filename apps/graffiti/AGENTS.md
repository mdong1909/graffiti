# Graffiti app

The Void app that is Graffiti. The [root AGENTS.md](../../AGENTS.md) applies too; paths here are relative to this folder. [`SECURITY.md`](SECURITY.md) lists what the app protects; keep it true when you change sign-in, access checks, file serving, the CSP, outbound requests or secrets.

## Running it

- `vp dev` here, or `pnpm run dev` at the root. Void reads `.env` in this folder (gitignored); `env.ts` lists every key. The dev server prints its URL and the email inbox URL.
- `pnpm exec void db seed` here (or `pnpm run db:seed` at the root) resets the local database, applies `db/migrations` and runs `db/seed.ts`.
- `pnpm exec void env check` validates `.env` against `env.ts`.

## Where things go

| What                                    | Where                                                                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| A page                                  | `pages/<group>/<path>.tsx`, with its loader and `head` in `<path>.server.ts` beside it                                                     |
| An API endpoint, file or image response | `routes/api/<path>.ts`, exporting `GET` / `POST` / ... built with `defineHandler`                                                         |
| Data a page reads or writes             | A fate type or mutation in `src/server/fate/<area>/`, registered in `src/server/fate/areas.ts`, served at `/fate`                         |
| A mutation not on fate yet              | A tRPC procedure in `packages/trpc/server/<area>-router/`, called through `/api/trpc`, until its area moves                               |
| Business logic                          | `packages/lib` (or `packages/ee` for enterprise features), not here                                                                       |
| Server-only app code                    | `src/server/`                                                                                                                             |
| Browser-only app code                   | `src/client/`; components in `src/components/`                                                                                            |
| Code and types used on both sides       | `src/shared/`                                                                                                                             |
| A background job                        | A definition and handler in `packages/lib/jobs/definitions/`, registered in `packages/lib/jobs/client.ts`; start it with `jobs.triggerJob` |
| A schedule                              | `crons/<job>.ts`                                                                                                                          |
| An environment key                      | `env.ts`, one comment per key                                                                                                             |

## Pages and loaders

- Page groups: `(authenticated)` (`/settings`, `/t/[teamUrl]`, `/o/[orgUrl]`, `/admin`), `(unauthenticated)` (sign-in, sign-up, password reset, invites), `(recipient)` (`/sign/[token]`, `/report/[token]`), `(share)` and `(profile)`. A group's `layout.tsx` wraps its pages; the group name is not part of the URL. `pages/_error.tsx` and `pages/_not-found.tsx` render errors and `c.notFound()`.
- A `.server.ts` file exports `loader = defineHandler(...)` and, usually, `head = defineHead(...)`; the page imports `type Props = InferProps<typeof loader>` from it. Return data directly: Void keeps `Date`, `bigint`, `Map` and `Set` across SSR and navigation. `export const ssr = false` renders a page only in the browser.
- **Every loader of a signed-in page calls `requireSession(c)`** (`src/server/require-session.ts`), and every admin loader calls `requireAdmin(c)` (`src/server/require-admin.ts`). `middleware/07.sections.ts` also guards those paths, but a client navigation can ask for a loader's data on its own, so the loader must check too. Team and organisation access goes through the library lookups (`getTeamByUrl`, `getOrganisationSession`), which throw when the user is not a member.
- Read shared page data (session, theme, banner, public config) with `useShared()`; `middleware/08.shared.ts` builds it.
- [`docs/page-port-guide.md`](docs/page-port-guide.md) is the recipe the pages were ported with; it has more examples (search params, redirects, head).

## Data through fate (`src/server/fate`, `/fate`)

Pages read and write data through [fate](https://fate.technology) at `/fate` (`routes/fate.ts`); tRPC stays only for areas not moved yet. The `fate` skill (`.agents/skills/fate/SKILL.md`) is the recipe; the rules:

- **Data goes through fate, not routes.** A route under `routes/api` is only for what fate cannot carry: file and image responses, uploads, OAuth and webhook callbacks, cron triggers, and the public API. A page never fetches its own JSON route.
- **Resolvers and mutations call `packages/lib` and keep today's checks.** A type's `byIds` and a mutation call the same library function the tRPC procedure called, with the same inline checks, copied as they are. fate adds no access layer of its own yet: a record the viewer may not see is left out of `byIds` (null for a root), and a refusal is the library's `AppError`.
- **An area is a folder** with `types.ts` (data views, `Entity` types, `fateType(...)`s, default-exporting its types) and, when it writes, `mutations.ts` (an `<area>Mutations` object of `viewerMutation(...)`s). List both in `areas.ts`; `areas.test.ts` fails until you do, because fate's generator cannot follow `import.meta.glob`.
- **A page loader prefetches** with `loadFatePage(c, (fate) => fate.request(...))` (`src/server/fate/page-reads.ts`) after its session and team checks, and the page renders `<AppFatePage>` (`src/client/fate/app-fate-page.tsx`) with `usePageRequest` inside. A client navigation skips the server read and fetches in the browser.
- **A mutation's errors** arrive as `AppError`s: wrap the call in `unwrapMutation(...)` (`src/client/fate/unwrap-mutation.ts`) and read the code with `AppError.parseError(error)`.
- **No live updates and no saved data yet.** There is no `/fate-live` route and no `persistence`; refetch with `useRefetch` after a write that changes a list fate cannot update itself.

## API routes (`routes/api`)

- **Each handler checks its own caller.** `07.sections.ts` skips `/api/*`. Call `requireAuth(c)` from `void/auth`, or check the token the route takes (a recipient token, a file token), before anything else.
- A new cookie-authenticated route that changes state under a prefix other than `/fate`, `/api/account`, `/api/trpc`, `/api/files`, `/api/ai` or `/api/csc` needs its prefix added to `GUARDED_PREFIXES` in `src/server/same-site.ts`.
- Rate-limit with `defineHandler(rateLimitMiddleware(limit), handler)` (`src/server/rate-limit.ts`), using a limit from `packages/lib/server-only/rate-limit/rate-limits.ts`.
- Serve stored files with `X-Content-Type-Options: nosniff`, and `Content-Disposition: attachment` for anything that is not a PDF the viewer asked for (see `routes/api/files/[token].ts`).

## Middleware

- `middleware/*.ts` runs on every request in filename order: `00.setup`, `02.request-metadata`, `03.content-policy`, `04.same-site`, `05.images-and-fonts`, `06.current-user`, `07.sections`, `08.shared`, `09.password-change-two-factor`. [`ARCHITECTURE.md`](../../ARCHITECTURE.md#request-flow) says what each does.
- Each file has its own number. A new one takes a free number at the point it must run (`01` is free), never a number another file uses.
- Void runs global middleware after its session middleware and before the `/api/auth/*` handler, so middleware can read `getSession()` and can refuse an auth request before Better Auth sees it (as `09` does).
- Keep middleware cheap for API calls: `08.shared.ts` only loads page data when `c.isPageRequest()`.

## `src/server/setup.ts`

- Packages never import `void/*`. Each exposes a setter (`setStorageProvider`, `setEmailSender`, `setDbConnectionProvider`, `jobs.setProvider`, `setConfigSource`, `setLogSink`, ...) and `setup.ts` registers the Void implementation once per isolate. Give a package a new platform feature the same way.
- `middleware/00.setup.ts` imports it for requests. **Every file in `workflows/` and `crons/` must `import '../src/server/setup'`** itself, since those never pass through middleware.
- Bindings that only exist per request (the Images binding, static assets for fonts) are applied by `applyWorkerBindings` (`src/server/runtime-bindings.ts`): from `05.images-and-fonts.ts` for requests and from `run-job.ts` for jobs.
- Nothing may read the environment at import time: in a Worker it only exists inside a request. Read `env` from `void/env` in the app, and `getConfig()` in packages, at the point of use.
- Dev-only fallbacks (the Better Auth dev secret, the example signing certificate, the rate-limit bypass) sit behind `import.meta.env.DEV`, so a build drops them.

## Auth

- `auth.ts` configures Better Auth through `defineAuth`: providers, plugins, rate limits and hooks. Users have integer ids (`generateId: 'serial'`).
- The hook bodies live in `src/server/auth/`: `policy.ts` (the sign-up and sign-in switches read from env), `hooks.ts` (sign-up checks, what runs after a user or session is created, security-event audit logs) and `organisation-sso.ts` (organisation SSO portals). Add new auth behaviour there and keep `auth.ts` to wiring.
- Inside `auth.ts`, load anything that touches the database or `@graffiti/lib` with `await import()` in the hook: `void prepare` evaluates the file to generate the auth schema, before that schema exists.
- `void/db`'s client is built from `db/schema.ts`, which leaves out Better Auth's tables. Packages query them through the mirrors in `packages/db/src/schema/auth-tables.ts`; `db/auth-schema.check.ts` fails the typecheck if a mirror drifts from `.void/better-auth-schema.ts`.
- The browser client is `src/client/auth-client.ts` (Void's client plus the two-factor, passkey and SSO plugins).

## Jobs and crons

- `workflows/run-job.ts` is the only Workflow; it runs any job from the registry, and each `io.runTask` in a handler is a Workflow step that retries on its own. Keep step results JSON-shaped.
- A cron file exports `cron` (the schedule) and a `defineScheduled` default that calls `startScheduledJob`. The instance id comes from the scheduled time, so a repeated run starts nothing.
- E2E specs fire a cron with `triggerScheduled({ cron })` from `packages/app-tests/e2e/fixtures/dev-server.ts`; the string must match the file's `cron` exactly.

## Tests

- Unit tests sit beside the code (`src/server/sections.test.ts`) and run with `vp test run` here.
- Anything that needs the database, the Worker or a browser is a Playwright spec in `packages/app-tests/e2e`.

## Read before working on

| Area                                               | Read                                                                         |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| Why something is the way it is                     | [`docs/decisions.md`](docs/decisions.md)                                     |
| Pages, loaders, layouts, head                      | `node_modules/void/docs/guide/pages-routing/`                                |
| API routes and middleware                          | `node_modules/void/docs/guide/server-routing.md`                             |
| Auth                                               | `node_modules/void/docs/guide/auth.md`, `node_modules/void/docs/reference/api/auth.md` |
| Database and migrations                            | `node_modules/void/docs/guide/database.md`, `guide/database/postgresql.md`   |
| Storage, email, KV                                 | `node_modules/void/docs/guide/storage.md`, `guide/email/`, `guide/kv.md`     |
| Workflows and crons                                | `node_modules/void/docs/guide/workflows.md`, `guide/jobs.md`                 |
| Env and secrets                                    | `node_modules/void/docs/guide/env-vars.md`                                   |
| CSP                                                | `node_modules/void/docs/guide/pages-routing/content-security-policy.md`      |
