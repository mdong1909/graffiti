# Graffiti app

The Void app that is Graffiti. The [root AGENTS.md](../../AGENTS.md) applies too; paths here are relative to this folder. [`SECURITY.md`](SECURITY.md) lists what the app protects; keep it true when you change sign-in, access checks, file serving, the CSP, outbound requests or secrets.

## Running it

- `vp dev` here, or `pnpm run dev` at the root. Void reads `.env` in this folder (gitignored); `env.ts` lists every key. The dev server prints its URL and the email inbox URL.
- `pnpm exec void db seed` here (or `pnpm run db:seed` at the root) resets the local database, applies `db/migrations` and runs `db/seed.ts`.
- `pnpm exec void env check` validates `.env` against `env.ts`.

## Where things go

| What                                    | Where                                                                                                                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A page                                  | `pages/<group>/<path>.tsx`, with its loader and `head` in `<path>.server.ts` beside it                                                                                                                       |
| An API endpoint, file or image response | `routes/api/<path>.ts`, exporting `GET` / `POST` / ... built with `defineHandler`                                                                                                                            |
| Data a page reads or writes             | A fate type or mutation: a tool's in its `fate.server.ts` and `mutations.server.ts`, the rest in `src/server/fate/<area>/`. Register both in `src/server/fate/areas.ts`; served at `/fate`                   |
| Code that queries the database          | A tool's in `src/tools/<tool>/`, the rest in `src/server/<area>/`, importing by relative path                                                                                                                |
| Logic that needs no table               | `packages/shared`, `packages/server` or `packages/client`, the lowest it can run in                                                                                                                          |
| A table                                 | `db/schema/`, then `void db generate`; if packages read its rows, also `packages/shared/src/records/rows.ts`                                                                                                 |
| Server-only app code                    | `.server.ts` files in `src/tools/<tool>/` when one tool needs it, `src/server/` when the app or several tools do                                                                                             |
| Browser-only app code                   | Components, hooks and views: a tool's in `src/tools/<tool>/`, the rest in `src/client/<area>/`                                                                                                               |
| Code and types used on both sides       | A tool's in `src/tools/<tool>/`, without `.server` in the name; the rest in `src/shared/`                                                                                                                    |
| A background job                        | A definition and handler: a tool's beside its code (`src/tools/esignature/emails/`), the rest in `src/server/jobs/definitions/`. Register it in `src/server/jobs/client.ts`; start it with `jobs.triggerJob` |
| A schedule                              | `crons/<job>.ts`                                                                                                                                                                                             |
| An environment key                      | `env.ts`, one comment per key                                                                                                                                                                                |

## Tools (`src/tools`)

- A feature is a tool, with its code together in `src/tools/<tool>/`. `esignature` is signing; it has no `tool.ts`, because it has no pages of its own and is used from a file.
- **A tool's `tool.ts` default-exports `defineTool({...})`** (`src/tools/define.ts`): its name, `href`, icon, colour, description and the permission needed to see it, never a role. `src/tools/registry.ts` collects them, and the navigation, the search, `/` and the sign-in guard read it, so don't list tools anywhere else. The permission only decides who is shown the tool; its pages and data check for themselves.
- A tool's pages are in `pages/(tools)/<tool>/`, at `/<tool>`; home, the `feed` tool, is at `/`. A contract opens on its file, so link to it with `src/tools/files/paths.ts`: `/files?file=[id]`, and `/files/[id]/edit` for the editor of its last request. `/esignature`, `/esignature/[id]` and the pages under it are old addresses that emails still use; `middleware/02.sections.ts` sends them on (`src/tools/esignature/documents/find-moved-document.server.ts`).
- **A file that only runs in the Worker ends in `.server.ts`**, its test in `.server.test.ts` and a job's handler in `.handler.server.ts`. Lint stops browser code importing one, except for its types.
- `esignature` has a folder for each large part, browser and Worker code side by side: `documents/` (envelopes, recipients, sending), `editor/` (the one page a request is set up on: signers, fields and sending, with the Konva `canvas/`), `signing/` (what a recipient's token reaches, with `auth/`, `fields/` and `csc/` remote signing), `viewer/` (a PDF's pages on screen, for all three), `pdf/` (drawing and sealing), `emails/` and `files/` (serving and uploading PDFs).
- `files` keeps every file of the estate, from its upload (`File`), with what is stored for it in `FileVersion`s that never change: `add-file.server.ts` adds an upload or a PDF signed here, `fate.server.ts` and `mutations.server.ts` are what the page reads and changes, and `routes/api/files/upload.ts` and `routes/api/files/pdf/[id].ts` take and serve the PDFs. It draws them with `esignature`'s `viewer/`. Its page is `/files` (`files-list.tsx`): every file as a tile, and at `/files?q=` what the header's search found. `file-browser.tsx` is what it shares with home: the tiles, their actions and the panel with the open file. `file-upload.tsx` is around every signed-in page: a PDF dropped anywhere is uploaded, and a notice in the corner says how far it is. `compress-pdf.ts` first draws a PDF's large pictures again as smaller JPEGs, in the browser, so the upload limit is for what is left. The original isn't kept, and a signed PDF is never changed. A file's details list its events, with how much smaller it was made and what the AI said of its categories; those two aren't posted on home.
- **A tool reports what happened in its `events.ts`**: its kinds, what each holds and how it reads as a sentence. The change calls `recordEvent(tx, ...)` (`src/server/events/record-event.ts`) in its own transaction, so there is never one without the other. It also tells Issues: a contract that goes out for signing opens an issue there (`issues/open-signing-issue.server.ts`), and its signatures close it. That issue gets no post on home until something else happens to it. The database refuses to change or delete an event, so nothing private goes in one. `src/tools/events.ts` collects the kinds.
- `feed` is home, `/` (`home.tsx`): the wordmark, then those events as posts to react to and comment on. `recordEvent` puts each event in a `FeedPost` (`feed/add-to-post.server.ts`), and `feed/post-key.ts` says which: an issue has one for good, and other things one a day. A comment moves its post to the top and a reaction doesn't. A comment on an issue's post is a comment on the issue, and never a row in `FeedComment`. `FeedRead` keeps how far each person has read, which nobody else is shown. A reader sees only the kinds of tools their role may see. `DocumentAuditLog` stays separate: it is the signing evidence, and signing writes both. The database refuses to change or delete it too; an event about a file holds its SHA-256, and a signature the version of the disclosure agreed to (`packages/shared/src/constants/signature-disclosure.ts`).
- **The bell tells people what involves them**, never what they did themselves. A `Notification` row is one thing one person is told, written in the transaction that made it happen: who owns or follows something is asked then, because it changes later. A tool lists what it tells in its `notifications.ts` (kinds as in `events.ts`; `src/tools/notifications.ts` collects them), and its `tell.server.ts` says who: `recordEvent` calls that for each event (`src/server/notifications/tell-of-event.ts`), and what isn't an event, such as a reaction, calls it itself. Both go through `notify`, and `takeBack` removes what was told of a comment or reaction that's gone. A row's `at` can be ahead of time, as a tender's closing is, and it shows from then. `findNotifications` leaves out what the reader's role no longer sees, and reads a comment's words from the comment. What's open on the page marks its own as read with `useReadWhileOpen` (`src/client/notifications`).
- `tenders` collects vendors' bids until a deadline. The estate must not learn more than which vendors have bid before it, so a new read of `TenderBid` or its files goes through `is-closed.server.ts`; triggers in the database refuse a late or moved bid and a changed deadline. A vendor has no account, only the link in their email (`/bid/[token]`). The link is sent in the request, not from a job, because a job's payload is stored. Its page is `/tenders` (`tender-list.tsx`), laid out as Files is: a filter over tiles, with the open tender, `/tenders?tender=[id]`, and the form for a new one in the panel at the side.
- `map` is the plan of the estate (`/map`), added once by an admin as a map file, in the estate settings. Until then the tool is locked (`needs` in its `tool.ts`, `hasMap` in the team's session). The drawing is one JSON document in `EstateMap`, and each note, camera or piece of equipment is a `MapPin`. An equipment pin points at an `EquipmentItem`, or at a tile whose things aren't told apart, and is on the map once; its name and icon come from Equipment, which links back with `/map?open=[id]`. Every change is checked as a whole map file (`packages/shared/src/estate-map/map-file.ts`) before it's saved, so what's saved can always be downloaded and imported again. What it draws is `packages/ui/src/estate-map`; how it's dragged, zoomed and turned is `packages/client/src/estate-map/usePlanView.ts`, with its arithmetic in `packages/shared/src/estate-map/plan-view.ts`. Issues will point at a stack or place by its id in the drawing, so a new drawing has to keep the ids.
- `equipment` is what the estate looks after (`/equipment`), from lifts to lounge chairs. A tile (`Equipment`) is one thing or several of the same. The ones that are told apart are `EquipmentItem`s, and a single thing has one that isn't shown; a tile without items stores only how many there are. An item is a place: what is in it is an `EquipmentUnit`, so replacing one keeps the old one's serial number and files. A file (`EquipmentFile`) is about the tile, an item or only one unit. Nothing is deleted, only retired. The page is `packages/ui/src/equipment`, and the types and what they mean are in `packages/shared/src/equipment`. It calls `files`, and asks `map` only what is on it. What happens to equipment belongs in Issues, so don't add servicing or dates here ([`0025`](../../.agents/plans/0025_equipment-feature.md)).
- `people` is who belongs to the estate, for everyone in it: `/people` shows the viewer, the estate and then everyone's face with the last thing each did, and `/people/[id]`, by the account's id, is one person's log: a calendar of the last year, colored by tool, then every event they did, a line each, where home gathers them into posts. Each person's color comes from their id (`defaultProfileColor`). It has no table and changes nothing. Members are managed in the estate's settings, and each person edits their own profile in theirs. Someone who has left has no page.
- `feedback` is the header's Feedback form and what it sends. It has no `tool.ts`, so the navigation doesn't list it, and nothing in the app shows what's sent: it's kept in the `Feedback` table and emailed with its files to one fixed address (`send-feedback-email.handler.server.ts`).
- `src/client` keeps the browser code the app itself or more than one tool needs, in a folder per area: `account/`, `auth/` (sign-in and registering from an invite), `fate/`, `layouts/` (`AppFrame`, the shell around signed-in pages; the banner and error screens), `navigation/` (account menu, search, and the sidebar's places that aren't tools), `settings/`, `team/`, `ui/` (form, dialog and table styles) and `url/` (links and search params).
- `src/server` keeps what the app itself or more than one tool needs. Its registries (`fate/areas.ts`, `jobs/client.ts`) call into the tool.

## Pages and loaders

- Page groups: `(authenticated)` (`/settings` and `/settings/estate`), `(tools)` (home, and a folder per tool, such as `/files`), `(unauthenticated)` (sign-in, password reset, invites), `(recipient)` (`/sign/[token]`), `(vendor)` (`/bid/[token]`) and `(share)`. A group's `layout.tsx` wraps its pages; the group name is not part of the URL. `pages/_error.tsx` and `pages/_not-found.tsx` render errors and `c.notFound()`.
- A `.server.ts` file exports `loader = defineHandler(...)` and, usually, `head = defineHead(...)`; the page imports `type Props = InferProps<typeof loader>` from it. Return data directly: Void keeps `Date`, `bigint`, `Map` and `Set` across SSR and navigation. `export const ssr = false` renders a page only in the browser.
- **Every loader of a signed-in page calls `requireSession(c)`** (`src/server/require-session.ts`), or `await requirePermission(c, permission)` (`src/server/require-permission.ts`) when the page needs one: the tool's own (`esignature.view`), `estate.manage` for the estate's settings. `middleware/02.sections.ts` also guards those paths, but a client navigation can ask for a loader's data on its own, so the loader must check too.
- **No address names a team.** `requirePermission` returns the person's team; elsewhere on the server ask `src/server/team/get-active-team.ts`, and in fate `ctx.getMembership()`. All of them give null, or refuse, once the membership ended. In the browser it is `useCurrentTeam()`. Never take the team from the request, except to check a record in the record's own team.
- A page's loader and `middleware/03.shared.ts` share one read of the team, `getPageTeam` (`src/server/request-state.ts`). A write reads it again.
- **Keep the Worker quick to start.** `src/server/setup.ts` and the middleware load each time a Worker starts, while someone waits for a page, so import a large library where it is first used (`await import(...)`), as `packages/email/mailer.ts` does.
- Read shared page data (session, color mode, banner, public config) with `useShared()`; `middleware/03.shared.ts` builds it.
- [`docs/page-port-guide.md`](docs/page-port-guide.md) is the recipe the pages were ported with; it has more examples (search params, redirects, head).

## Data through fate (`/fate`)

Pages read and write data through [fate](https://fate.technology) at `/fate` (`routes/fate.ts`). The `fate` skill (`.agents/skills/fate/SKILL.md`) is the recipe; the rules:

- **Data goes through fate, not routes.** A route under `routes/api` is only for what fate cannot carry: file and image responses, uploads, OAuth callbacks, cron triggers, and the public API. A page never fetches its own JSON route.
- **Every type and mutation needs a rule in `src/server/fate/policy.ts`**: a permission, or `own` when it answers only for the person asking. `policy.test.ts` fails when one is missing, and at run time a missing rule refuses everyone.
- **Resolvers and mutations still call the area's library code, which checks the record.** The rule says the viewer's role may do this kind of thing; the library function checks the same permission in the record's own team. A record the viewer may not see is left out of `byIds` (null for a root), and a refusal is an `AppError`.
- **An area is a folder** in `src/server/fate/` with `types.ts` (data views, `Entity` types, `fateType(...)`s, default-exporting its types) and, when it writes, `mutations.ts` (an `<area>Mutations` object of `viewerMutation(...)`s). A tool's are `fate.server.ts` and `mutations.server.ts` in the folder they belong to, or `<name>.fate.server.ts` when a folder has several. List both in `areas.ts`; `areas.test.ts` fails until you do, because fate's generator cannot follow `import.meta.glob`.
- **A page loader prefetches** with `loadFatePage(c, (fate) => fate.request(...))` (`src/server/fate/page-reads.ts`) after its session and team checks, and the page renders `<AppFatePage>` (`src/client/fate/app-fate-page.tsx`) with `usePageRequest` inside. A client navigation skips the server read and fetches in the browser.
- **A page whose loader returns only that exports `clientProps`** returning `NAVIGATED_PAGE` (`src/shared/fate-page.ts`), so a client navigation opens it on what fate has cached and never waits for the loader. Its loader and `head` don't run then, so set the title with `useHead` too, put anything else the page needs in its fate type (`EquipmentPage.today`), and return `undefined` for an address the loader redirects (`/?q=`). `AuthenticatedLayout` handles a session or a membership that ended.
- **A page's requests are written once**, with `definePageRequests` (`packages/shared/src/fate/pageRequests.ts`) in the tool's `views.ts`: the loader calls `.load(fate)` and the page exports `prefetch = ….prefetch()`, so a visit asks for its data at once and not after its loader. A page whose request needs something only its loader knows can't. Put `prefetch` on a link only when its page's loader changes nothing: `/sign/[token]` records that the document was opened.
- **A mutation's errors** arrive as `AppError`s: wrap the call in `unwrapMutation(...)` (`src/client/fate/unwrap-mutation.ts`) and read the code with `AppError.parseError(error)`.
- **No live updates and no saved data yet.** There is no `/fate-live` route and no `persistence`; refetch with `useRefetch` after a write that changes a list fate cannot update itself.

## API routes (`routes/api`)

- **Each handler checks its own caller.** `02.sections.ts` treats `/api/*` as public. Call `requireAuth(c)` from `void/auth` and check a permission (`hasActivePermission`, or the library function the route calls), or check the token the route takes (a recipient token, a file token), before anything else.
- A new cookie-authenticated route that changes state under a prefix other than `/fate`, `/api/account`, `/api/bid`, `/api/feedback`, `/api/files`, `/api/csc`, `/api/invite`, `/api/setup` or `/api/sign` needs its prefix added to `GUARDED_PREFIXES` in `src/server/same-site.ts`.
- Rate-limit with `defineHandler(rateLimitMiddleware(limit), handler)` (`src/server/rate-limit.ts`), using a limit from `src/server/rate-limit/rate-limits.ts`.
- Serve stored files with `X-Content-Type-Options: nosniff`, and `Content-Disposition: attachment` for anything that is not a PDF the viewer asked for (see `routes/api/files/[token].ts`).

## Middleware

- `middleware/*.ts` runs on every request in filename order: `00.request`, `01.same-site`, `02.sections`, `03.shared`, `04.password-change-two-factor`. [`ARCHITECTURE.md`](../../ARCHITECTURE.md#request-flow) says what each does.
- Each file has its own number. A new one takes the number at the point it must run, never one another file uses. Per-request setup that cannot refuse a request goes in `00.request`, not a new file.
- Void runs global middleware after its session middleware and before the `/api/auth/*` handler, so middleware can read `getSession()` and can refuse an auth request before Better Auth sees it (as `04` does).
- Keep middleware cheap for API calls: `03.shared.ts` only loads page data when `c.isPageRequest()`.

## `src/server/setup.ts`

- Packages never import `void/*`. Each exposes a setter (`setStorageProvider`, `setEmailSender`, `setDbConnectionProvider`, `jobs.setProvider`, `setConfigSource`, `setLogSink`, ...) and `setup.ts` registers the Void implementation once per isolate. Give a package a new platform feature the same way.
- `middleware/00.request.ts` imports it for requests. **Every file in `workflows/` and `crons/` must `import '../src/server/setup'`** itself, since those never pass through middleware.
- Bindings that only exist per request (the Images binding, static assets for fonts) are applied by `applyWorkerBindings` (`src/server/runtime-bindings.ts`): from `00.request.ts` for requests and from `run-job.ts` for jobs.
- Nothing may read the environment at import time: in a Worker it only exists inside a request. Read `env` from `void/env` in the app, and `getConfig()` in packages, at the point of use.
- Dev-only fallbacks (the Better Auth dev secret, the example signing certificate, the rate-limit bypass) sit behind `import.meta.env.DEV`, so a build drops them.

## Auth

- `auth.ts` configures Better Auth through `defineAuth`: providers, plugins, rate limits and hooks. Users have integer ids (`generateId: 'serial'`).
- The hook bodies live in `src/server/auth/`: `policy.ts` (the sign-in providers and Turnstile secret read from env) and `hooks.ts` (who may get an account or a session, security-event audit logs). Add new auth behaviour there and keep `auth.ts` to wiring.
- Inside `auth.ts`, load anything that touches the database with `await import()` in the hook: `void prepare` evaluates the file to generate the auth schema, before that schema exists.
- `void/db`'s client is built from `db/schema.ts`, which leaves out Better Auth's tables. Our code queries them through the mirrors in `db/schema/auth-tables.ts`; `db/auth-schema.check.ts` fails the typecheck if a mirror drifts from `.void/better-auth-schema.ts`.
- The browser client is `src/client/auth/auth-client.ts` (Void's client plus the two-factor and passkey plugins).

- **Ask for a permission, never a role.** `packages/shared/src/constants/permissions.ts` lists the permissions, and which role holds them; an admin holds them all. Use `hasPermission(team.access, …)` when you have the team, and `hasActivePermission(userId, …)` when you don't. `user.role` belongs to Better Auth's admin plugin and means nothing here.
- Accounts are by invite only ([`SECURITY.md`](SECURITY.md) has the rules). A new way to sign in must reach `user.create` through Better Auth, so the hooks check it. Nothing else inserts a user except `registerFromInvite` and `db/estate.ts`.
- A person is never deleted: `endMemberships` (`src/server/team/`) switches the account off and keeps their name on past work. Filter members with `isActiveMember` wherever a query lists or trusts a membership.

## Jobs and crons

- `workflows/run-job.ts` is the only Workflow; it runs any job from the registry, and each `io.runTask` in a handler is a Workflow step that retries on its own. Keep step results JSON-shaped.
- A cron file exports `cron` (the schedule) and a `defineScheduled` default that calls `startScheduledJob`. The instance id comes from the scheduled time, so a repeated run starts nothing.
- E2E specs fire a cron with `triggerScheduled({ cron })` from `packages/testing/e2e/fixtures/scheduled.ts`; the string must match the file's `cron` exactly.

## Tests

- Unit tests sit beside the code (`src/server/sections.test.ts`) and run with `vp test run` here.
- Code that queries the database is a unit test too, on in-process Postgres: `createTestDb()` in `db/testing/test-db.ts`.
- Anything that needs the Worker, a browser or several database connections at once is a Playwright spec in `packages/testing/e2e`.

## Read before working on

| Area                           | Read                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| Why something is the way it is | [`docs/decisions.md`](docs/decisions.md)                                               |
| Pages, loaders, layouts, head  | `node_modules/void/docs/guide/pages-routing/`                                          |
| API routes and middleware      | `node_modules/void/docs/guide/server-routing.md`                                       |
| Auth                           | `node_modules/void/docs/guide/auth.md`, `node_modules/void/docs/reference/api/auth.md` |
| Database and migrations        | `node_modules/void/docs/guide/database.md`, `guide/database/postgresql.md`             |
| Storage, email, KV             | `node_modules/void/docs/guide/storage.md`, `guide/email/`, `guide/kv.md`               |
| Workflows and crons            | `node_modules/void/docs/guide/workflows.md`, `guide/jobs.md`                           |
| Env and secrets                | `node_modules/void/docs/guide/env-vars.md`                                             |
| CSP                            | `node_modules/void/docs/guide/pages-routing/content-security-policy.md`                |
