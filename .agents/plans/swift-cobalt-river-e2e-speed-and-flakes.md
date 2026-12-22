---
date: 2026-12-21
title: E2E speed and flakiness analysis
---

## Summary

The local E2E run takes 9.5 minutes because one thread runs the whole app server, and that thread spends most of its time on requests that are not app work.

- `vp dev` serves the app from a single `workerd` isolate, which runs JavaScript on one thread. Under the suite it sits at 85–95% CPU while the machine is 70% idle. Adding Playwright workers past 6 makes every test slower and the run no faster.
- 68–90% of that thread's CPU per page load goes to JavaScript module requests (`/src/*`, `/pages/*`, `/fonts/*`). Void's dev asset routing sends each one through the Worker's full middleware chain before Vite serves the file. That chain builds a Better Auth instance, looks up the session and opens a new Postgres connection with SCRAM auth, for every module. An editor page load makes 115 of these requests.
- Excluding those paths from Worker routing (3 lines in Void) took the full suite from **571s to 292s** in a measured run, with 0 flaky tests.
- Production has a cousin of this bug: the built `wrangler.json` has `run_worker_first: ["/**"]`, so every hashed JS chunk, font and image runs the Worker's auth middleware.

Every number below was measured on 2026-12-21 at `d597d6ded` on the M5 Pro (18 cores, 24 GB), unless marked as an estimate.

---

## Update, 2026-12-22, evening (patch measured, suite pruned)

| Run                                                            | Wall     | Passed         | UI test-seconds | UI median |
| -------------------------------------------------------------- | -------- | -------------- | --------------- | --------- |
| Void 1.19 unpatched                                            | **581s** | 596, 17 failed | 3,160           | 5.7s      |
| `module.css` patch and two React Compiler fixes                | **424s** | 618            | 2,288           | 4.1s      |
| Plus lazy icons, fewer sleeps, pruned tests; server already up | **269s** | 572, 4 failed  | 1,567           | 3.4s      |
| Same, test race fixed, 8 UI workers; server already up         | **280s** | 577, 0 flaky   | 2,189           | 4.4s      |
| Same again                                                     | **263s** | 577, 0 flaky   | 2,051           | 4.2s      |
| Same, 6 UI workers, cold server (two runs: 311s and 318s)      | **311s** | 577, 0 flaky   | 1,636           | 3.4s      |

What the patch alone did not explain: `@phosphor-icons/react` is prebundled whole in dev, and its 1,512 icon files build about 9,000 React elements as they load. That was 530 ms of browser CPU on every page load, and it arrived with the new UI, after the 292s run below. `lazyPhosphorIcons` in `apps/graffiti/vite.config.ts` defers it: browser CPU for the documents page went from 595 ms to 270 ms.

Eight UI workers were no faster than six, so the cap stays at six.

Done from the list below: items 7, 12 (except the admin rules and drag helpers), 13, 14, 15, and part of 16. The tests under `e2e/api/trpc` checked fate and `/api/search`, so they moved instead of going away. New coverage: upload to sealed PDF, rejection, the sender signing their own document, the scheduled sweeps, a wrong password.

Product bugs the suite turned up, all fixed: pagination and the branding save bar went stale under React Compiler, a dialog reloaded the list with an old filter, and the signing-complete page never offered the download when the document was sealed while it was open.

Open: `teams/team-preferences.spec.ts` "manage branding preferences" failed once in a full run (the select went back to "No") and passed on retry. 110 repeats did not reproduce it.

## Update, 2026-12-22 (Void 1.19, `6ed788643`)

Void 1.19 shipped the dev routing fix (item 1) and builds Better Auth once per isolate (item 6). The suite still got slower:

| Run                                                                  | Wall     | Passed        | UI test-seconds | UI median |
| -------------------------------------------------------------------- | -------- | ------------- | --------------- | --------- |
| `main` on Void 1.19                                                  | **675s** | 617, 1 failed | 3,522           | 6.6s      |
| Void 1.18 with the routing fix, the day before (fewer tests, old UI) | 299s     | 617           |                 |           |

The new layouts (#72) style components with CSS Modules: 161 `*.module.css` files, about 26 per page. Void 1.19 lets `.ts`, `.tsx`, `.jsx`, `.vue` and `.svelte` module requests skip the Worker, but not `.css`, so each stylesheet runs every middleware first, at about 13 ms of Worker CPU each.

| Signed-in load of `/` (documents)                        | Worker CPU | Hydrated |
| -------------------------------------------------------- | ---------- | -------- |
| Void 1.19                                                | 560 ms     | 1288 ms  |
| Void 1.19 + `module.css` in its source module extensions | 300 ms     | 1008 ms  |

`patches/void@1.19.0.patch` adds `module.css` to that list (`VOID-WORKAROUND(dev-css-modules)` in `pnpm-workspace.yaml`). `.module.css` is Vite's CSS Modules convention, so no app answers it as a URL; plain `.css` stays on the Worker. The full-suite time with the patch is still to be measured: the checkout was in use by other sessions.

What remains per page load after the patch, by Worker CPU:

| Request                                                  | CPU         |
| -------------------------------------------------------- | ----------- |
| The document (SSR)                                       | 100–130 ms  |
| `POST /fate` (team documents query)                      | 28 ms       |
| `GET /api/auth/get-session` (`SessionProvider` on mount) | 20 ms       |
| `GET /src/app.css` (plain CSS, still on the Worker)      | 14 ms       |
| `POST /fate` (viewer teams, `SessionProvider` on mount)  | 14 ms       |
| `GET /fonts/*` (public file)                             | 13 ms       |
| 2 × `POST /_void/csp-report`                             | 3–4 ms each |

Next, in order:

1. Measure the full suite with the patch, then raise UI workers (item 4) until flakes return.
2. Item 7: skip `SessionProvider`'s first refresh when `initialSession` is set. Two Worker requests per page, about 34 ms, in production too. Limits and quota fetches went away with the EE code and organisations.
3. Item 12: `waitForContentsAutosave` sleeps 2.5s in 28 calls. The editor already tracks `isAutosaving`; expose it as a `data-autosaving` attribute and wait on it.
4. Look at SSR cost, now the biggest single request.
5. Item 11 (Postgres auth): each request still opens a connection with SCRAM. `docker/development/compose.yml` publishes 54320 on every interface, so bind it to `127.0.0.1` before switching to `trust`.

The `manage-team` flake (item 3) is gone upstream: team URLs use `Date.now()` now.

## Measurements

### Full runs

| Run                                            | Wall     | Passed | Flaky | UI test-seconds | UI median |
| ---------------------------------------------- | -------- | ------ | ----- | --------------- | --------- |
| Baseline (`pnpm run test:e2e` defaults)        | **571s** | 698    | 3     | 3,006           | 5.2s      |
| Void dev routing fix only                      | **292s** | 701    | 0     | 1,395           | 2.1s      |
| Routing fix, `ui` project first, 10 UI workers | **266s** | 699    | 2     | 2,337           | 3.5s      |

The baseline's 571s is 30s of setup (`void db seed`, server start, warm-up), then the `api` project alone for 35s on 10 workers, then the `ui` project alone for 506s on 6 workers. The UI phase is UI test-seconds ÷ 6 almost exactly, so wall time is set by how long each UI test takes.

The `api` project runs first because it is listed first and takes all 10 global worker slots; UI tests only start once the last API test has been dispatched.

### Worker scaling (the same 53 UI tests: unified settings, envelope items, admin global search)

|                         | Mean test | Wall  | `workerd` CPU          |
| ----------------------- | --------- | ----- | ---------------------- |
| 1 worker                | 1.7s      | 88s   | 47%                    |
| 6 workers               | 4.7s      | 43s   | 82%                    |
| 12 workers              | 9.5s      | 45s   | 81%, one timeout flake |
| 6 workers, routing fix  | 2.1s      | 19.5s | 72%                    |
| 12 workers, routing fix | 3.5s      | 16.6s | 76%                    |
| 16 workers, routing fix | 4.9s      | 19.0s | 71%                    |

Before the fix, 6 workers ran only 2× as fast as one, and most of a test's time was spent queued behind other workers' requests. After the fix the server is the limit again from about 12 workers, so the next speedups come from cheaper requests, not more workers.

### Server CPU per request (`workerd` CPU time, idle server, before the fix)

| Request                                         | CPU     |
| ----------------------------------------------- | ------- |
| One app-source module (`/src/x.ts`), signed out | 4.0 ms  |
| One app-source module, signed in                | 7.4 ms  |
| `GET /api/auth/get-session`                     | 10 ms   |
| `POST /fate` (small query)                      | 9–10 ms |
| `GET /api/limits`                               | 9 ms    |
| `POST /api/auth/sign-in/email`                  | 43 ms   |
| SSR `/settings/profile`                         | 23 ms   |
| SSR `/t/:team/documents`                        | 52 ms   |

| Full browser page load       | Requests | Server CPU | Of which module requests |
| ---------------------------- | -------- | ---------- | ------------------------ |
| Documents list               | 325      | 690 ms     | 470 ms (64 modules)      |
| Envelope editor              | 477      | 990 ms     | 820 ms (115 modules)     |
| Signing page                 | 410      | 710 ms     | 640 ms (88 modules)      |
| Profile settings             | 277      | 390 ms     | 300 ms (42 modules)      |
| Envelope editor, routing fix | 477      | **140 ms** | 0 ms                     |

A fresh browser context also downloads 28–33 MB per page in dev (266–477 requests). Every test gets a fresh context, so it pays this on every test. That cost lands on the browser and Vite's Node process, not on `workerd`.

### Where `workerd` spends its time under load

CPU profile of the isolate while the 53-test subset ran on 6 workers, before the fix (43s busy of a 50s window):

| Cost                                               | Share | Cause                                                                                                                                               |
| -------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opening a Postgres connection                      | ~21%  | Void's `void/db` creates `Pool({ max: 1 })` per request, so each request connects and runs SCRAM-SHA-256 (PBKDF2 in `pg`'s `deriveKey` alone is 7%) |
| Building Better Auth                               | ~14%  | `runVoidAuthMiddleware → createVoidAuth` builds a new instance per request. `twoFactor()`'s zod `.meta()` calls are 2.8s of it                      |
| zod                                                | ~11%  | Mostly the Better Auth plugin schemas above                                                                                                         |
| Vite module runner                                 | ~5%   | `getWorkerEntryExport` and runner overhead, dev only                                                                                                |
| scrypt for sign-in                                 | 4%    | N=16384, r=16, 43 ms per sign-in                                                                                                                    |
| drizzle                                            | 4%    |                                                                                                                                                     |
| The app's own code (`apps/graffiti`, `packages/*`) | ~3%   |                                                                                                                                                     |
| React SSR                                          | <1%   |                                                                                                                                                     |

The isolate is doing framework and connection overhead per request, not app logic. That is why the number of requests matters more than what each one does.

---

## Root causes

### 1. Void routes module requests through the Worker in dev

Void sets `run_worker_first: ["/**"]` because the Worker owns SSR routing. In dev it exempts only Vite's own paths (`void/dist/plugin-worker-environment-*.mjs:66`, `packages/void/src/plugin-worker-environment.ts:22` upstream):

```ts
export const DEV_ASSET_ROUTING_EXCLUSIONS = [
  "!/@vite/*",
  "!/@id/*",
  "!/@fs/*",
  "!/@react-refresh",
  "!/@svelte/*",
  "!/node_modules/*",
  "!/__uno.css",
];
```

App files are served at `/src/*` and `/pages/*`, and public files at `/fonts/*` etc., so each one runs every middleware (`runVoidAuthMiddleware`, then `middleware/00`–`09`) before the Worker hands it to Vite. Adding `'!/src/*', '!/pages/*', '!/fonts/*'` removed them from the isolate entirely (measured above).

### 2. Production builds route assets through the Worker too

`apps/graffiti/dist/ssr/wrangler.json` has `"run_worker_first": ["/**"]` with no exclusions. Under `vp preview`, a request for `/assets/AnimatePresence-*.js` or `/fonts/caveat-regular.ttf` failed inside `runVoidAuthMiddleware`, which shows every asset runs the auth middleware. In production that means a billed Worker invocation per uncached asset, a Better Auth build and, with a session cookie, a session lookup over Hyperdrive. Its cost per asset was not measured (preview needs `BETTER_AUTH_SECRET` wired in).

### 3. Every request pays fixed framework costs

- A new Better Auth instance per request, with every plugin rebuilt.
- A new Postgres connection per request, with a full SCRAM handshake. In production Hyperdrive pools the far side, but the Worker still connects per request.
- Each `Promise.all` in a request queues on that single connection.

### 4. Pages make requests that repeat what the server render already had

After hydration, every authenticated page makes:

- `GET /api/auth/get-session` and then `POST /fate` (viewer organisations), from `SessionProvider`'s mount effect (`packages/lib/client-only/providers/session.tsx:126`). It refreshes even when `initialSession` came from the server, then replaces the session object and re-renders the tree just as a test starts typing.
- `GET /api/limits` (`packages/ee/server-only/limits/provider/client.tsx:60`).
- `POST /fate` for quota flags (`organisation-quota-banner.tsx`).
- Two `POST /_void/csp-report`, because pages break the report-only CSP (inline `<style>` without a nonce, `eval`).

Once the module requests are gone, these 6 requests are about 40% of a page load's server CPU, and each one is a Worker invocation in production.

### 5. Hydration mismatches

Across the baseline and fixed runs the server logged:

- 104 × `<div>` inside `<p>`
- 46 × `<button>` inside `<button>`
- 4 × `<h2>` inside `<h2>`
- 20 × `Hydration failed`, on `/admin/documents`, `/admin/unsealed-documents` and `/t/[teamUrl]/settings/webhooks/[id]`

When hydration fails, React throws away the server HTML and renders the tree again on the client. That is slower for users, and a test that already holds a locator to a node can find it detached.

---

## Flakiness

Seen in these runs:

| Test                                                                                               | Cause                                                                                                                                    | Fix                                                                       |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `teams/manage-team.spec.ts` (2 tests, baseline)                                                    | `team-${nanoid()}`: nanoid's alphabet has `-` and `_`, which `ZTeamUrlSchema` rejects at the end or doubled, so about 1 call in 12 fails | Use `alphaid`, as `unified-settings` and `manage-organisation` already do |
| `envelope-editor-v2/envelope-actions.spec.ts` "delete draft document" (baseline and 10-worker run) | Waits 5s for a "Document deleted" toast                                                                                                  | Assert on the outcome (URL, row gone) instead of the toast                |
| `documents/cancel-documents.spec.ts` MEMBER test (10-worker run)                                   | Toast or visibility timing under load                                                                                                    | Same                                                                      |
| `envelope-items.spec.ts:376` (12 workers before the fix)                                           | 5s `toBeVisible` timeout while the server was saturated                                                                                  | The server fixes; flakes rise and fall with server saturation             |

From reading the suite (counts from grep at HEAD):

- 40 toast assertions (`expectToastTextToBeVisible`). Toasts disappear on a timer, so they fail when the server is slow.
- `admin-rules-engine.spec.ts:237` triggers the `*/15 * * * *` crons, which run 4 global sweeps (expire recipients, seal documents, reminders, rate-limit cleanup) over every worker's rows. The `0 3 * * *` trigger deletes rule matches that other tests in the same file count.
- Admin rule priority is set as max + 1 without a lock (`admin-rules-engine.spec.ts:80`, `reorder-admin-rules.spec.ts:17`). Global search looks up numeric ids that can match other tests' rows.
- 133 `not.toBeVisible()` and 99 `toHaveCount(0)` in UI specs, many right after a page load, where they pass before the page has rendered anything. 9 `expectDevInboxMessageCount(x, 0)` checks look once, but the email is sent later by a workflow.
- Serial mode in `cancel-documents.spec.ts` and `delete-documents.spec.ts` chains 15 tests (133s) although each seeds its own data.
- 208 `.first()`, 54 `.nth()` and 9 `.last()` in UI specs.

---

## Plan

Ordered by measured or estimated effect per unit of effort. "Also prod" marks changes that speed up the product, not only the suite.

### Phase 0: one PR, about an hour

1. **Exclude app files from Worker routing in dev.** **Shipped in Void 1.19; CSS Modules patched on top (see the update above).** Fixed upstream instead of patched here: [voidzero-dev/void#1451](https://github.com/voidzero-dev/void/pull/1451) gives each top-level project folder a dev exclusion unless a page, route or redirect can answer a path under it. For graffiti that covers `/src/*` and `/pages/*`, not `/fonts/*`. Graffiti gets it by upgrading Void. **Measured with an equivalent hand patch: 571s → 292s, 3 flaky → 0.**
2. **List the `ui` project before `api`** in `playwright.config.ts`, so API tests take the slots UI leaves free instead of delaying UI by about 30s. **Done. Measured alone: 571s → 537s, 0 flaky.**
3. **Fix the `manage-team` flake**: `alphaid` instead of `nanoid`. **Done. 15 repeats of the file passed with retries off.**
4. **Raise UI workers to 8**, not more until phase 1. 10 workers saved another 26s but brought back 2 load flakes. **Waits for item 1:** without it the server is already saturated at 6 workers.

Expected after phase 0: about 4.5 minutes, measured at 266–292s.

### Phase 1: cut what each request costs (also prod)

5. **Assets in production**: exclude Void's built asset folders (`/assets/*`, public files) from `run_worker_first` in production builds too, or short-circuit them before the auth middleware. This is a Void change; measure the per-asset cost in `vp preview` first.
6. **Better Auth once per isolate** (**done in Void 1.19**): Void should cache the instance per isolate, keyed on the env it was built from. Until then, try building the plugins whose options don't depend on `env` (`twoFactor`, `admin`, `passkey`, `sso`) once at module scope in `auth.ts`. That cuts the 2.8s of zod `.meta()` per 43s; check that Better Auth tolerates sharing plugin objects across instances before relying on it. Up to about 14% of server CPU.
7. **Drop the repeated post-hydration fetches** (root cause 4): skip `SessionProvider`'s first refresh when `initialSession` is set (keep the focus refresh), and seed limits and quota flags from the server render. That is 4 fewer Worker invocations per navigation in production, and no tree re-render while a test types.
8. **Fix the CSP violations** that send 2 reports per page. That has to happen before CSP leaves report-only anyway.
9. **Fix the hydration errors** (root cause 5). Start with `<div>` in `<p>` and `<button>` in `<button>`, which are in shared components.
10. **Fewer queries on the documents page**: across the requests of one load of `/t/[team]/documents`, the team is looked up about 5 times (`getTeamById` / `getTeamByUrl` in `find-documents.ts:107`, `get-stats.ts:68`, `fate/team/types.ts:119,156`, `fate/envelope/types.ts:856`) and the user twice. `getStats` runs 7 separate counts that could be one query. Within a request every query queues on its single connection, so these add up in latency as well as CPU.
11. **Postgres auth for local and CI test databases**: `POSTGRES_HOST_AUTH_METHOD: trust` in `docker/development/compose.yml` and the CI service removes the PBKDF2 per connection, about 7% of server CPU (estimate from the profile). An existing volume keeps its `pg_hba.conf`, so it needs recreating or editing. Local only; production goes through Hyperdrive.

Expected after phase 1: about 25–35% less server CPU per page load, which buys back the worker headroom for 10–12 UI workers without load flakes. This is an estimate; re-measure with the subset.

### Phase 2: stop the suite waiting on itself

12. **Remove fixed sleeps.** 42 `waitForTimeout` calls (20 in fixtures), the biggest:
    - `JOB_SETTLE_MS` (5s, 13 call sites) in `admin-rules-engine.spec.ts`, now the slowest file at 90s. Poll for the effect instead.
    - `waitForContentsAutosave` (2.5s, 28 calls). Expose the editor's existing `isAutosaving` as a `data-autosave` attribute and wait on it. That is faster, and it also fixes a race with the 2.0s debounce plus network time.
    - `clickEnvelopeEditorStep` (200ms, 67 calls), `signSignaturePad` (200ms, 25 calls), and the 1–2s drag helpers.
13. **Make seeding cheap**: memoize the scrypt hash of `'password'` in `packages/db/seed/insert-user.ts` (47ms × 626 `seedUser` calls).
14. **Turn the matrices into API tests**: about 13 role × visibility tests in `teams/team-documents.spec.ts` overlap `api/documents/document-visibility-access.spec.ts`, and most of `documents/find-documents.spec.ts` (32 tests) checks filters the fate `documents` query can check without a page. Keep 2–3 UI smoke tests each.
15. **Remove serial mode** from the two documents specs.
16. **Move browser-free tests to `api`**: about 20 UI tests only use `request` (`envelope-expiration-*`, `test-unauthorized-document-access`, 4 of 5 in `envelope-contents-inserted-on-send`). 142 of 209 API tests take `{ page }` only to reach `page.context().request`; give them `{ request }` and they stop starting Chromium.
17. **Flake hardening**:
    - Assert on outcomes, not toasts.
    - Give tests that fire global crons, or rewrite global admin rules, their own serial project, or scope them to their own rows.
    - Make negative assertions wait for a positive anchor first (the list rendered, then the row is absent).

### Phase 3: test what ships

18. **Run E2E against a production build** (`vp build --mode test` + `vp preview`). This drops the Vite module runner (5% of server CPU), React's dev build and 300–500 module requests per page. It needs test-mode replacements for what only `vp dev` serves:
    - the dev inbox (10 specs)
    - `/__void/scheduled` (1 spec)
    - `/api/dev/storage` (global setup and 4 specs)
    - the dev auth secret and signing certificate (`setup.ts:66`)

    `setup.ts:62` already accepts `MODE === 'test'` for the rate-limit bypass, so there is a precedent. Do this after phase 1, or the production-asset routing (root cause 2) adds back part of what phase 0 removed.

---

## CI

- CI hasn't run since 2026-12-21 morning: every job stops at start with "recent account payments have failed or your spending limit needs to be increased". Fix billing before judging CI timings.
- When it last ran, the 4 E2E shards took 14–30 minutes each.
- On a 4-vCPU runner `calculateWorkers()` gives (4 − 2) / 2 = **1 UI worker**, so each shard runs its UI tests one at a time. CI also gets the dev routing fix's full benefit, since one `workerd` serves each shard.
- After phase 0, try 2–3 UI workers per shard, or 2 shards on larger runners.

---

## How these numbers were taken

- Full runs: `NODE_OPTIONS='--import vite-plus/register' PLAYWRIGHT_JSON_OUTPUT_NAME=… pnpm exec playwright test --reporter=json,dot` in `packages/testing`, with no dev server already on port 3000.
- Worker scaling and the routing fix: a config extending `playwright.config.ts` that overrides `workers` (with `retries: 0`) and runs `settings/unified-settings`, `envelope-editor-v2/envelope-items` and `admin/global-search`. The routing fix was applied by editing `node_modules/void/dist/plugin-worker-environment-*.mjs` and restarting the server; the file has been restored.
- Per-request CPU: the change in `ps -o time` of the `workerd` process over 25–50 sequential requests of one kind.
- Profile: `Profiler.start` over the Miniflare inspector (`ws://127.0.0.1:9231/graffiti`, connecting with an `Origin` header). The profiler samples wall time, so its shares match CPU only while the isolate is saturated, as it was here.
