---
date: 2026-12-21
title: Testing Infrastructure
---

## Goal

Make graffiti's tests faster, less flaky and broader in what they cover.

The finished state:

- Unit tests still run in about 5 seconds and work on a fresh checkout.
- Server and database code is tested in-process against PGlite (Postgres compiled to WebAssembly), the way gravity tests its D1 code against in-memory SQLite.
- Playwright covers only journeys that need a browser and finishes in CI in about 10 minutes.
- A test that passes only on retry is reported, not hidden.
- CI reports coverage and fails when coverage drops.

This plan is written for coding agents. Phases 1 and 2 run in order. Phase 3's spike (step 1) runs right after Phase 1 because it decides whether the rest of Phase 3 goes ahead. Phase 2 can run alongside Phase 3.

---

## Where things stand (2026-12-21, after #54)

Main has moved since the first draft of this plan:

- tRPC and React Query are gone (#54). Pages read and write through fate (`apps/graffiti/src/server/fate`), whose types and mutations call `packages/lib` functions. `packages/trpc` and `packages/auth` no longer exist.
- The schema now comes from SQL migrations in `apps/graffiti/db/migrations` (7 files, `void db seed` applies them), not `drizzle-kit push`.
- E2E runs in CI, in 4 shards, each with its own Postgres and dev server.
- `apiSignin` no longer sleeps.
- All test infrastructure is in `packages/testing` (`refactor/merge-app-tests-into-testing`): the shared Vitest setup and the Playwright suite in `packages/testing/e2e`. Unit tests sit beside their code in every package, as in gravity, including the two raster tests that draw PDFs with pdf.js.

### Unit tests (Vitest)

| Where                 | Test files | Tests                  | Source files |
| --------------------- | ---------- | ---------------------- | ------------ |
| `packages/lib`        | 56         | 636 passing, 4 skipped | 613          |
| `apps/graffiti`       | 33         | 119                    | 720          |
| `packages/email`      | 2          | 7                      | 61           |
| `packages/signing`    | 1          | 5                      | 6            |
| `packages/pdf-canvas` | 1          | 2                      | 9            |
| `packages/testing`    | 1          | 3 (checks the setup)   | 11           |
| `packages/ui`         | 0          | 0                      | 90           |
| `packages/ee`         | 0          | 0                      | 43           |
| `packages/db`         | 0          | 0                      | 41           |

- `pnpm test` takes 5.5s. `packages/lib` takes 3.6s of that, most of it `server-only/pdf/insert-page-overlay.test.ts`, whose 4 `it.skip` tests are the 4 skipped ones.
- Every test is pure logic. Nothing touches the database, because AGENTS.md bans it in unit tests. The fate tests check ids, paging and errors, not who may read what.
- `apps/graffiti`'s tests need `.void/tsconfig.json`, so they fail on a fresh checkout until `pnpm run typegen` runs.
- There is no coverage provider.

### E2E tests (Playwright, `packages/testing/e2e`)

- 150 spec files and 741 tests. The biggest areas are the envelope editor v2 (26 files), API (23, mostly `e2e/api/fate`), envelopes (21), admin (12) and teams (11).
- 27 PNG baselines in `visual-regression/` are compared with pixelmatch to check rendered PDFs.
- Two projects: `api` (`e2e/api/**`) and `ui` (everything else).
- Things that make the suite slow or flaky:
  - 57 `waitForTimeout` calls in 21 files, about 51s of fixed sleeps per run. `e2e/fixtures/envelope-editor.ts` alone has 18, and every editor spec goes through it.
  - No shared signed-in session: about 1,400 `seed*` calls, and 467 `apiSignin` calls, each a sign-in request plus a page load.
  - 291 `.nth()`/`.first()` calls.
  - `retries: 4` on CI hides flaky tests.
  - `trace` and `video` are `retain-on-failure`, so every test records them.
  - 24 `test.skip`. Most skip with a reason when the environment can't run them (Graffiti Cloud only, CSC only, no webhook receiver, rate limits bypassed). The rest need work:
    - permanent skips with no reason: `document-auth/action-auth.spec.ts` (global auth) and `teams/default-recipients.spec.ts` (removing default recipients)
    - seed and download helpers written as tests: `envelopes/envelope-alignment.spec.ts`, `envelope-overflow.spec.ts` and `envelope-content-alignment.spec.ts`

### Compared with gravity

|                                                     | graffiti   | gravity                                     |
| --------------------------------------------------- | ---------- | ------------------------------------------- |
| TS source files (excluding tests)                   | ~1,610     | ~3,840                                      |
| Unit test files                                     | 94         | ~1,360                                      |
| Rough share of source files with a test beside them | ~6%        | ~35%                                        |
| Unit test cases                                     | ~770       | ~10,700                                     |
| Server/database code tested without a browser       | none       | 86 test files, using `@gravity/testing/env` |
| Browser E2E tests                                   | 741, in CI | none                                        |

Gravity follows the same rule, that unit tests stay in one process. It can still test database code because D1 is SQLite, which runs inside the test process. Postgres doesn't, so in graffiti "no database" has meant "no data tests". PGlite closes that gap.

`void/testing` doesn't close it on its own: `createTestEnv()` gives D1 apps a database, but a Postgres app has to pass its own `DATABASE_URL`, already migrated (`node_modules/void/docs/guide/testing.md`).

---

## Phase 1: Faster

1. Add a signed-in session fixture. Seed one user per worker, sign in once, save the session (`storageState`), and use it in tests that don't care which user they run as.
2. Replace `waitForTimeout` with web-first assertions (`expect(locator).toBeVisible()`, `expect.poll`). Start with `e2e/fixtures/envelope-editor.ts` (18), then `webhooks/webhooks-crud.spec.ts` (6), `documents/delete-documents.spec.ts` (6) and `features/include-document-certificate.spec.ts` (4).
3. Set `trace` and `video` to `on-first-retry` in `packages/testing/playwright.config.ts`.
4. Make `insert-page-overlay.test.ts` fast: parse its PDF fixture once per file, or trim the fixture to the pages it needs. Turn on `vp run` caching so packages that haven't changed skip their tests.
5. Make `pnpm test` pass on a fresh checkout. Either have the app's `test` script run `void prepare` first, or drop its need for `.void/tsconfig.json`.

**Done when:** the unit run is under 3s, and the E2E suite has no `waitForTimeout` in its fixtures or in the top 10 files.

---

## Phase 2: Less flaky

1. Set `retries: 1` on CI. Report tests that pass only on retry, and keep a quarantine list for known-flaky tests.
2. Add a lint rule for `packages/testing/e2e` that bans `waitForTimeout`, and `.nth()` without a comment explaining it.
3. Give each test unique data (names, emails, tags) wherever tests share global rows. `e2e/admin/rules/admin-rules-crud.spec.ts` already does this.
4. Fix or delete the two permanent `test.skip` (`action-auth`, `default-recipients`). Move the seed and download helpers out of the three `envelopes/*` specs into `packages/testing/scripts/`.
5. Add a scheduled workflow that runs the suite with `--repeat-each=5` and ranks tests by how often they fail.

**Done when:** E2E runs on every PR in about 10 minutes and passes on its first attempt 20 runs in a row.

---

## Phase 3: In-process Postgres with PGlite

### Why it fits

- `packages/db/src/client.ts` already lets you swap the connection with `setDbConnectionProvider`, so tests have a place to plug in without module mocking.
- The schema is plain SQL in `apps/graffiti/db/migrations`. A test can apply those files to PGlite in order, the same SQL production runs.
- The only extension is `pg_trgm` (created in the baseline migration), and PGlite ships it.
- With tRPC gone, permission checks sit in one place: the `packages/lib` functions that fate's `byIds` and mutations call. Testing those functions covers the API.

### Steps

1. **Spike, in one PR.** Add `@electric-sql/pglite` and use `drizzle-orm/pglite`. Apply the migrations and enable `pg_trgm`. Run one real `lib/server-only` function against it. Measure:
   - how long one PGlite instance takes to start (expected 100–300ms)
   - how long applying the migrations takes
   - whether the Drizzle queries in `lib` run unchanged

   If the startup cost or behaviour gaps rule PGlite out, stop and fall back to one Postgres container per CI job, with a schema per worker, passed in as `DATABASE_URL`.

2. **Test database helper in `packages/testing`.** Apply the migrations once per Vitest worker, dump the data directory, and load a fresh copy for each test file, so each file starts clean without migrating again. Export `createTestDb()`. Port seed helpers from `packages/testing/e2e/fixtures` and `packages/db/seed`.
3. **Let tests hand in the database.** Widen `Db` in `client.ts` from `NodePgDatabase` to `PgDatabase`, so code written for `node-postgres` also accepts the PGlite database. Add `setDbForTests()` with a reset that restores the original. AGENTS.md bans `vi.resetModules()`, so module state needs an explicit reset like this.
4. **Change the rules in AGENTS.md.**
   - "no database" becomes "no external database: use `createTestDb()` from `@graffiti/testing`".
   - Narrow "Anything that needs the real database, server or browser is a Playwright test" to the server and the browser.
5. **Write the first tests where the gaps are largest:**
   - permissions in the `lib` functions fate calls: wrong user, wrong team, missing role, for each fate type and mutation
   - token and session checks (`lib/server-only/auth`, share links, recipient tokens)
   - envelope and recipient writes in `lib/server-only`
   - API request parsing (the public API routes under `apps/graffiti/routes`)
6. **Move pure-API E2E specs down.** The 23 `e2e/api` specs (18 under `e2e/api/fate`) and the fate access specs (`organisations/organisation-fate-access`, `teams/team-fate-access`, `server/fate-webhooks-access`) become PGlite tests. Playwright keeps the editor, the signing flow and the PDF pixel comparisons.

### Risks

- **Concurrency.** PGlite runs a single connection, so tests that need real concurrency (row locks, two transactions racing) stay in E2E.
- **Memory.** Each instance uses about 30–50 MB, so cap the number of Vitest workers.
- **Raw SQL.** Some raw SQL or Postgres features may behave differently. The spike will show this.
- **Production differences.** Production runs Postgres through Hyperdrive (see `0013_steady-amber-orbit-void-cloud-migration.md`). PGlite tests check query logic, not Hyperdrive's pooling. E2E still covers the real connection path.

**Done when:** every fate type and mutation has permission tests that run in milliseconds, and `e2e/api` is gone or nearly gone.

---

## Phase 4: Coverage

1. Add `@vitest/coverage-v8` to `testConfig()` in `packages/testing/config.ts` and report coverage in CI, with no threshold at first.
2. Add tests that enforce repo rules, in the style of gravity's `packages/testing/src/checks`. Candidates:
   - no `waitForTimeout` in E2E
   - no `vi.mock`
   - every fate mutation has a permission test
3. Split CI's unit tests into parallel jobs by area once they take more than a couple of minutes, as gravity does.
4. Add a coverage ratchet: CI fails if coverage drops below what `main` has.

**Done when:** coverage shows on every PR and can't drop without a deliberate change to the ratchet.
