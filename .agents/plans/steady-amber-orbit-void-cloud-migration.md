---
date: 2026-12-20
title: Void Cloud Migration
---

## Goal

Move graffiti off its self-hosted Node + Docker stack onto [Void](https://void.cloud) and deploy it to the owner's Void platform at `api.mdong.fyi`. Every external service gets replaced by what Void has built in, and the repo ends up shaped like gravity (`/Users/michael/Code/gravity`) wherever that makes sense.

The finished state:

- `apps/graffiti/` is a native Void app: `void.config.ts`, `env.ts`, `auth.ts`, `db/`, `pages/`, `routes/`, `middleware/`, `crons/`, `workflows/`, the same as `gravity/apps/gravity/`. Every workspace package is `@graffiti/*`; nothing is named Documenso except `apps/docs`, which this plan doesn't touch.
- It uses Drizzle through `void/db` on PostgreSQL via Hyperdrive, and Better Auth through `void/auth`.
- Files live in R2 (`void/storage`), mail goes out through `void/email`, background work runs on Workflows (`void/workflows`) and `crons/`, AI runs on `void/ai`, KV is `void/kv`, and logs go to `void/log`.
- Every PDF step (overlays, certificates, audit logs, signing) runs in the Worker in plain JavaScript. There are no native modules and no Sandbox.
- There is no public API, no API tokens and no support channel. Webhooks and external 2FA stay. tRPC serves the app's own UI until Phase 3 replaces it with Void's loaders, page actions and typed routes.
- It deploys with `void deploy --platform void`, with no Docker, Redis, S3, SMTP, Inngest or Vertex.

This plan is written for coding agents. Phases run in order. Workstreams inside a phase run in parallel unless a workstream says otherwise.

---

## Decisions

### Made by the owner (2026-12-20)

| #   | Decision         | Choice                                                                                                                                                                                                                              |
| --- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Database         | **PostgreSQL through Hyperdrive** (`database: 'pg'`). Not D1. Interactive transactions stay (`db.transaction`). The owner provides the Postgres host.                                                                               |
| D2  | Existing data    | **Fresh start.** No data migration. Delete the 178 Prisma migrations and generate a new baseline. There is no password-hash compatibility, no session carry-over and no file backfill.                                              |
| D3  | Deploy target    | **The owner's Void platform**: `void connect https://api.mdong.fyi`, then `void deploy --platform void`.                                                                                                                                 |
| D4  | Frontend         | **Port React Router v7 to native Void pages** (`@void/react`), so `void/auth` works. `void/auth` only works in native Void apps (`guide/auth.md`, first warning).                                                                      |
| D5  | Licensing        | **Remove the EE license client and every license gate** (P0-I). The features stay and are switched on per organisation by subscription claims alone. `packages/ee` stays its own package with its `LICENSE` file.             |
| D6  | DOCX upload      | **None.** Uploads are PDF only (P0-E).                                                                                                                                                                                             |
| D7  | Custom email     | **Dropped**: org email domains, admin email transports and per-org senders (P0-C). Org and team reply-to addresses stay.                                                                                                           |
| D8  | HSM signing      | **Dropped for now** (P0-E). Only the `local` transport stays: documents are signed with a P12 certificate kept as a secret.                                                                                                       |
| D9  | `apps/docs`      | **Left alone**, including its package name. No workstream edits it.                                                                                                                                                               |
| D10 | Names            | **Everything becomes graffiti**: `apps/graffiti` with package `graffiti`, every workspace package `@graffiti/*`, env keys without `DOCUMENSO`, and the product name in UI, emails and PDFs (P0-0).                               |
| D11 | Supplied later   | The owner provides the production Postgres URL, the custom domain and the email sending domain later. Nothing before Phase 4 waits on them.                                                                                       |
| D12 | Public API       | **None** (P0-F). Delete the `/api/v2` and `/api/v2-beta` REST API (tRPC-to-OpenAPI), its download routes, CORS, API tokens and the procedures only the API called.                                                               |
| D13 | Support          | **None** (P0-F). Delete the support ticket form and page, Plain, and the `SUPPORT_EMAIL` contact lines in emails and pages.                                                                                                       |

### Defaults chosen in this plan (the owner can override any of them before Phase 0 starts)

| #   | Default                                                                                                                                                                                                                         | Why                                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| X1  | The rename (D10) is the first PR of Phase 0 (P0-0), done by one agent with a codemod before anything else starts: `git mv apps/remix apps/graffiti`, package `graffiti`, `@documenso/*` → `@graffiti/*`.                                       | Matches gravity (`apps/gravity`, package `gravity`). It touches about 1,470 files, so it has to land before parallel work starts or every branch conflicts. |
| X2  | Pin `void` and `@void/react` to the same version gravity uses (1.18.0 today), plus the `drizzle-orm` that version expects (0.45.x, relational queries v1).                                                                                    | Both repos move together, and gravity's workarounds apply.                                                                                                  |
| X3  | Keep tRPC through Phase 2, mounted at one catch-all route (`routes/api/trpc/[...path].ts`) for the app's own UI. Phase 3 replaces it with Void's built-ins (P3-T, required).                                                  | Void doesn't need tRPC; gravity has none. But it has about 245 procedures called from 209 client files. Rewriting the data layer during Phase 2, while the runtime, routing, auth, storage, email and jobs also change, would make failures hard to trace. Spike S5 proves the replacement pattern early. |
| X4  | Background jobs run as one generic Workflow, `workflows/run-job.ts`. Its `step.do` / `step.sleep` back the existing `JobRunIO`.                                                                                                     | `runTask`, `wait` and `triggerJob` map one-to-one onto the Workflows step API, so the 33 job definitions stay as they are.                 |
| X5  | Server-side Konva draws on **`@graffiti/pdf-canvas`**, a new pure-JS canvas that writes PDF operators through `@libpdf/core` instead of going through skia-canvas (Track P). The browser renders page images for AI. Image work done by sharp moves to the **Cloudflare Images** binding. | Native modules can't load in a Worker. The server draws only six Konva shapes, and `@libpdf/core` already has fonts, subsetting, images and opacity. This keeps one renderer shared by the editor and the seal, and needs no container. A Sandbox running today's code is the fallback (Track P). |
| X6  | Rate limits stay database-backed: the existing bucketed-counter design, on Postgres through Drizzle. Auth limits use Better Auth's `rateLimit: { storage: 'database' }`.                                                                     | Void platforms refuse the `ratelimits` binding, and KV is eventually consistent, which is wrong for counters.                                                  |
| X7  | Remove these, since they have no Void equivalent and aren't needed: Inngest, BullMQ/Redis/Bull Board, Azure Blob, S3/CloudFront, SMTP/Resend/MailChannels/nodemailer, AWS SES email domains, admin-defined email transports, Playwright/Browserless HTML-to-PDF, Google Cloud HSM signing, Gotenberg DOCX conversion, Plain, the public REST API (`trpc-to-openapi`) and API tokens, the EE license server, Prisma read replicas, Datadog pprof, pino. | Each is either replaced by a Void built-in or is dead weight in a Worker.              |
| X8  | Webhooks and external 2FA stay (the owner may use them later). Webhook delivery runs as the `execute-webhook` job on Workflows (P2-F), and external 2FA keeps sending its codes through the team's webhook.                       | They're outbound calls to URLs a team configures, not an API graffiti serves, so D12 doesn't cover them. Spike S10 checks their SSRF guard in workerd. |
| X9  | Org-level OIDC SSO moves to Better Auth's `sso` plugin. Google, Microsoft and generic OIDC become Better Auth providers (`genericOAuth` for OIDC). Passkeys, 2FA and Turnstile use Better Auth's `passkey`, `twoFactor` and `captcha` plugins. User roles and disabling use the `admin` plugin. | These are the built-in counterparts of what `packages/auth` hand-rolls today.                                                                      |
| X10 | User IDs stay integers: `advanced.database.generateId: 'serial'`.                                                                                                                                                                                              | Thousands of call sites type `userId: number`. Void's auth docs cover serial IDs.                                                                |
| X11 | Every envelope is V2. Once P0-F deletes the only routes that create V1 envelopes (the API's `document/create` and `createDocumentTemporary`), the V1 field insertion code goes (P0-J).                                         | The UI already creates V2 envelopes, and the fresh start (D2) means no V1 data exists. This drops 1,060 lines and `@cantoo/pdf-lib`. |
| X12 | Workstreams in Phases 0 and 1 merge into `main` through PRs (the app keeps running on Node). Phase 2 runs on an integration branch, `void-migration`, and merges to `main` once when E2E passes.                                                                            | `main` can't be half Node and half Worker.                                                                                                       |

---

## Service map

| Today                                                                        | Where                                                              | After                                                                                                     | Void docs                                          |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Node + Hono server, React Router v7, Docker                                  | `apps/graffiti/server/*`, `docker/`                                   | Native Void app on Workers: `routes/`, `middleware/`, `pages/`                                            | `guide/server-routing.md`, `guide/pages-routing/*` |
| PostgreSQL via Prisma 6 + Kysely + zod-prisma-types                          | `packages/prisma`, 515 files, about 1,970 call sites                     | PostgreSQL via Hyperdrive, Drizzle through `void/db`, `void/schema-pg`, `void/drizzle-zod`                     | `guide/database.md`, `guide/database/postgresql.md` |
| Custom auth (Arctic OAuth, oslo sessions, simplewebauthn, TOTP, bcrypt)      | `packages/auth`, `packages/lib/server-only/{auth,2fa}`             | `void/auth` (Better Auth) with `auth.ts` plugins                                                          | `guide/auth.md`, `reference/api/auth.md`           |
| S3 / Azure, presigned URLs; BYTES_64 in the DB                               | `packages/lib/universal/upload/*`                                  | R2 through `void/storage`, files streamed through app routes                                              | `guide/storage.md`                                 |
| nodemailer: SMTP, Resend, MailChannels; admin email transports; SES domains | `packages/email/mailer.ts`, `packages/ee/server-only/lib/*`        | `void/email` `sendEmail`; domains registered with `void email domain add`                                 | `guide/email/*`                                    |
| Jobs: local (DB + HTTP self-call), Inngest, BullMQ (Redis)                   | `packages/lib/jobs/client/*`                                       | `workflows/run-job.ts` (Cloudflare Workflows) plus `crons/*.ts`                                            | `guide/workflows.md`, `guide/jobs.md`              |
| In-process cron (`jobsClient.startCron()`)                                   | 6 cron job definitions                                             | `crons/<job>.ts`, one per job                                                                              | `guide/jobs.md`                                    |
| Google Vertex AI (AI SDK)                                                    | `packages/lib/server-only/ai/*`                                    | `void/ai` (Workers AI / AI Gateway models)                                                                | `guide/ai.md`                                      |
| Konva on skia-canvas (native) for field overlays, certificates, audit logs   | `packages/lib/server-only/{pdf,konva}/*`, `universal/{field,content}-renderer` | Konva on `@graffiti/pdf-canvas` (pure JS, `@libpdf/core` underneath), in the Worker                | Track P                                            |
| pdfjs + skia-canvas rasterizing pages for AI field detection                 | `packages/lib/server-only/ai/pdf-to-images.ts`                     | The browser renders page images with the pdfjs it already loads, and uploads them                         | Track P                                            |
| sharp (avatars, logos, content images, QR PNG, resize for AI)                | `packages/lib/utils/images/*`, `server-only/data-content/normalize-image.ts` | Cloudflare Images binding (`cloudflare.images`). The certificate QR becomes vector shapes.       | `guide/images.md`                                  |
| Fonts read with `fs` from `public/fonts`                                     | `packages/lib/server-only/pdf/helpers.ts`                          | Fetched from static assets on first use, cached per isolate; CJK only when the text needs it               | `guide/edge/*` (static assets)                     |
| satori OG image                                                              | `_share+/share.$slug.opengraph.tsx`                                | `void/image` `renderOgImage`                                                                              | `guide/og-images.md`                               |
| EE license client, its cache file and the gates that read it                 | `packages/lib/server-only/license/*`, admin claim forms, CSC transport | Deleted (D5)                                                                                          |                                                    |
| Site-settings (banner) read on every signed-in page load                     | `_authenticated+/_layout.tsx`, `packages/lib/server-only/site-settings/*` | `void/kv` cache, 60 s TTL, deleted on write                                                                | `guide/kv.md`                                      |
| pino logger                                                                  | `packages/lib/utils/logger.ts` (126 importers)                     | `void/log` `logger`                                                                                       | `reference/api/resources.md`                       |
| `env()` + `process.env` + `window.__ENV__`, 122 `NEXT_*` keys, dotenv-cli    | `packages/lib/utils/env.ts`, `.env.example`                        | `env.ts` with `defineEnv`, `void secret put`, `VITE_*` client values                                      | `guide/env-vars.md`                                |
| Turnstile (custom verify)                                                    | `packages/lib/server-only/captcha/verify-captcha.ts`              | Better Auth `captcha` plugin (Cloudflare Turnstile)                                                       | Better Auth docs                                   |
| Plain support API and the support ticket form                                | `packages/lib/plain/client.ts`, `support-ticket-form.tsx`          | Deleted (D13)                                                                                             |                                                    |
| Public REST API: tRPC-to-OpenAPI at `/api/v2`, `/api/v2-beta`; API tokens    | `server/trpc/hono-trpc-open-api.ts`, `trpc/server/open-api.ts`, `api-token-router` | Deleted (D12)                                                                                   |                                                    |
| Inbucket (dev mail), Gotenberg, Redis (Docker)                               | `docker/development/compose.yml`                                   | Void dev inbox at `/__void/inbox`. Postgres stays in compose for local dev only.                           | `guide/email/sending.md#local-development`         |

Paths under "Void docs" are relative to `node_modules/void/docs/`, which exists once Phase 2 installs `void`. Until then, read the same files in gravity's install: `/Users/michael/Code/gravity/node_modules/.aube/void@1.18.0*/node_modules/void/docs/`.

---

## Target layout

```text
apps/graffiti/
  AGENTS.md  README.md  SECURITY.md
  void.config.ts      # database: 'pg', routing, head, worker compatibility, cloudflare.images
  vite.config.ts      # voidPlugin, @void/react (React compiler), tailwind
  env.ts              # defineEnv: every key, one comment each (see gravity/apps/gravity/env.ts)
  auth.ts             # defineAuth: providers, plugins, hooks
  tsconfig.json       # extends ../../tsconfig.base.json and ./.void/tsconfig.json
  void.lock.json  .void/project.json
  db/
    schema.ts         # export * from '@graffiti/db/schema' (gravity's db/schema.ts does the same with @gravity/server)
    migrations/       # generated by `void db generate`
    seed.ts           # defineSeed: initial users, orgs, teams
  middleware/         # 00.content-policy.ts 00.same-site.ts 00.request-metadata.ts 01.current-user.ts 02.sections.ts …
  pages/              # layout.tsx, layout.server.ts, _error.tsx, _not-found.tsx, (unauthenticated)/ (recipient)/ t/ o/ settings/ admin/ …
  routes/api/         # trpc/[...path].ts  files/  ai/  csc/[...path].ts  health.ts  avatar, branding logos …
  crons/              # expire-recipients-sweep.ts  seal-document-sweep.ts  send-signing-reminders-sweep.ts
                      # cleanup-rate-limits.ts  cleanup-admin-rule-matches.ts
  workflows/          # run-job.ts
  public/             # fonts/ served as static assets for pdf-canvas
  src/{client,server,shared}/
  docs/               # production.md  recovery.md  decisions.md
packages/             # every package is @graffiti/<folder>
  db/                 # @graffiti/db (was packages/prisma): schema, relations, enums, row types, zod, Node client for tests and scripts
  pdf-canvas/         # @graffiti/pdf-canvas: the canvas Konva draws on server-side, which writes PDF (Track P)
  lib/ trpc/ ee/ email/ signing/ ui/ assets/ tailwind-config/ tsconfig/ app-tests/
  (auth/, prisma/ deleted)
apps/docs/            # untouched (D9)
```

### Gravity files to copy patterns from (read only; never edit gravity)

| Pattern                                                    | Gravity file                                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Root AGENTS.md Void block and `VOID-WORKAROUND(<slug>)` tags | `gravity/AGENTS.md`                                                                                      |
| `void.config.ts`, compatibility date and flags             | `gravity/apps/gravity/void.config.ts`, `gravity/packages/tooling/src/void.js` (`APP_COMPATIBILITY_*`)    |
| `env.ts`, one comment per key                              | `gravity/apps/gravity/env.ts`                                                                            |
| `auth.ts` with `defineAuth`                                | `gravity/apps/gravity/auth.ts`, `gravity/packages/server/src/cloudflare-access/auth.ts`                  |
| `db/schema.ts` composing package tables, `userTable` FKs   | `gravity/apps/gravity/db/schema.ts`                                                                      |
| Numbered global middleware                                 | `gravity/apps/gravity/middleware/*` (`00.content-policy.ts`, `00.same-site.ts`, `01.current-user.ts`)     |
| Pages with `.server.ts` loaders, `_error`, `_not-found`    | `gravity/apps/gravity/pages/*`                                                                           |
| Crons that are idempotent per scheduled run                | `gravity/apps/gravity/crons/*`, `gravity/packages/server/src/schedules/*`                                |
| Production and recovery runbooks                           | `gravity/apps/gravity/docs/production.md`, `gravity/docs/recovery.md`                                    |
| Packages that import `void/*` list `void` as a peer        | `gravity/packages/server/package.json`                                                                   |

---

## Rules for every agent

1. **Read first.** Read the root `AGENTS.md`, this plan, and the Void docs your workstream names. After Phase 2 starts, also read `apps/graffiti/AGENTS.md`. Use Void's CLI and typed APIs, never raw Wrangler config.
2. **Own your files.** Each workstream lists what it owns. Don't edit files another running workstream owns. If you need a change there, write it down in your PR description and tell the coordinator.
3. **Work in a worktree** on your own branch. Phases 0, 1 and 3 branch from `main`; Phase 2 branches from `void-migration`. Never run `git stash`, and never push to `main` or `void-migration` directly. Open a PR.
4. **Keep the app running at every merge.** Phases 0 and 1: `pnpm --filter graffiti run typecheck` (`@documenso/remix` before P0-0 lands), `pnpm run lint`, and the E2E specs your change touches all pass on Node. Phase 2: the same through Void (`vp check`, `vp test`, E2E against `vp dev`).
5. **Remove, don't stub.** When a provider or feature goes, delete its code, env keys, schema columns, tests and docs in the same PR. Run `knip` if it's set up, otherwise grep, and confirm nothing references it. Don't add new uses of the legacy paths P3-L removes (secondary IDs, `internalVersion`, the legacy response mappers, v1 webhooks).
6. **Tag workarounds.** Any hack around a missing Void feature gets a `// VOID-WORKAROUND(<slug>): <what replaces it>` comment, as in gravity.
7. **Never deploy, create cloud resources or set secrets** without the owner's go-ahead for that specific action. That covers `void deploy`, `void secret put`, `void db set-url`, `void email domain add` and `void domain add`.
8. **Never print or commit secrets.** Don't read `.env` aloud in reports. Test values go in `db/seed.ts` or test fixtures.
9. **Follow the repo's code style** (`AGENTS.md`, `CODE_STYLE.md`): Drizzle queries get one property per line, the same as the Prisma rule; `type` over `interface`; no one-line `if`s; no narrating comments.
10. **Tests follow `AGENTS.md`'s testing rules:** never mock. Behavior that crosses I/O gets a Playwright E2E test; unit tests cover pure functions only.
11. **Report** what you changed, what you verified and how, and what you didn't verify.

---

## Order of work

```text
Phase 0  Trim (Node)               P0-0 rename (one agent) ─► P0-A … P0-J in parallel (ordering below) ──┐
                                                             ▼
Phase 1  Prisma → Drizzle (Node)   P1-0 schema (one agent) ─► P1-1 … P1-8 call sites in parallel ─► P1-9 delete Prisma
Track P  PDF off native (Node)     starts after P0-0 and P0-J, runs alongside Phase 1, merges before P2-0
                                                             ▼
Phase 2  Become a Void app         P2-0 scaffold + spikes (one agent)
                                     ├─► P2-A pages     ├─► P2-B routes and middleware   ├─► P2-C auth
                                     ├─► P2-D storage   ├─► P2-E email                    ├─► P2-F jobs
                                     ├─► P2-G PDF and images  ├─► P2-H KV and rate limits  ├─► P2-I env cleanup
                                     ├─► P2-J logging   ├─► P2-K AI                       ├─► P2-L signing
                                     └─► P2-M tests ───────────────────────────────────────► P2-Z integration
                                                             ▼
Phase 3  Gravity alignment and cleanup: P3-L remove legacy compatibility ─► P3-T replace tRPC with Void loaders,
         page actions and typed routes
                                                             ▼
Phase 4  Deploy to api.mdong.fyi   (owner-gated)
```

Why this order: everything that can be proven on today's Node stack (the trim, and the biggest change, the ORM swap) is done and proven with the existing Playwright suite **before** the runtime moves. Phase 2 then changes only the runtime, routing, auth and bindings. Phase 3 leaves a cleaned-up, working Void repo on `main` before anything is deployed, so Phase 4 ships only the finished shape.

---

## Phase 0: Trim (Node, parallel)

Goal: shrink the surface before porting, so Phase 1 ports fewer tables and call sites. The app keeps running on Node after every PR.

### P0-0 Rename to graffiti (one agent; blocks the rest of Phase 0)

Owns every file it rewrites; nothing else runs until it merges.

1. `git mv apps/remix apps/graffiti`; package name `graffiti`. Update every path that names `apps/remix`: root `package.json` scripts, `pnpm-workspace.yaml`, `turbo.json` if present, Playwright config, Vite configs, Dockerfiles and scripts (still used until Phase 3), CI workflows, `AGENTS.md`, `ARCHITECTURE.md` and the other plans in `.agents/plans/` (this plan already uses the new names).
2. Rename every workspace package except `apps/docs` (D9) from `@documenso/<name>` to `@graffiti/<name>` (`assets`, `auth`, `ee`, `email`, `lib`, `prisma`, `signing`, `tailwind-config`, `trpc`, `tsconfig`, `ui`, `app-tests`). Rewrite imports, `package.json` dependencies, tsconfig `paths` and `extends`, Vite aliases and `knip`/lint configs with one scripted find-and-replace on `@documenso/` limited to the workspace names, so the npm dependencies `@documenso/skia-canvas` and `@documenso/nodemailer-resend` keep their names until their own workstreams delete them. Run `pnpm install` to refresh the lockfile.
3. Env keys that name the product: `NEXT_PRIVATE_DOCUMENSO_LICENSE_KEY` goes with P0-I. Rename any other `DOCUMENSO` key.
4. Product name: replace "Documenso" with "Graffiti" in UI text, email templates, PDF certificate and audit-log text, the signing reason and contact info defaults, page titles and `package.json` descriptions. **Keep** copyright and license notices (`LICENSE`, `packages/ee/LICENSE`, `packages/ee/FEATURES`, file headers): AGPL requires them. Check E2E specs that assert on the name.

**Done when:** `git grep -n '@documenso/'` finds only `apps/docs`, the two npm dependencies above and the lockfile entries for them; `git grep -nw Documenso` outside `apps/docs` finds only license and copyright notices; typecheck, lint and the full E2E suite pass on Node.

### P0-A … P0-J (parallel, after P0-0)

Where workstreams share files they go in order: P0-F before P0-J (P0-F deletes the routes P0-J would otherwise edit), and P0-D before P0-J for `seal-document.handler.ts`. P0-H goes last.

| ID   | Workstream                                    | Owns                                                                                                                                                        | Steps                                                                                                                                                                                                                                                                                                                                                                       |
| ---- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0-A | Job providers                                 | `packages/lib/jobs/client/{inngest,bullmq}.ts`, Bull Board wiring, Redis bits of `docker/development/compose.yml`                                           | Delete Inngest and BullMQ (with `ioredis`, `@bull-board/*`, `inngest`). Keep `local.ts` until P2-F. Remove `NEXT_PRIVATE_JOBS_PROVIDER`, `NEXT_PRIVATE_INNGEST_*`, `NEXT_PRIVATE_REDIS_*` and `NEXT_PRIVATE_BULLMQ_*`. Delete `.agents/plans/bright-emerald-flower-bullmq-background-jobs.md`, which this replaces.                                                                                                                      |
| P0-B | Storage providers                             | `packages/lib/universal/upload/providers/azure-blob-provider.ts`                                                                                            | Delete Azure (`@azure/storage-blob`). Keep S3 for local Node dev until P2-D.                                                                                                                                                                                                                                                                                                 |
| P0-C | Email transports and domains                  | `packages/email/transports/*`, `packages/email/mailer.ts`, `packages/ee/server-only/lib/*email-domain*`, admin `email-transport` and `email-domains` routers, pages, specs | D7. Keep only `smtp-auth` (dev Inbucket) until P2-E. Delete Resend, MailChannels and `smtp-api`, the admin **email transports** feature (router, pages, `EmailTransport` model, e2e `admin/email-transports/*`), the **org email domains** feature (SES: `EmailDomain`, `OrganisationEmail`, the `sync-email-domains` job, the `emailDomains` claim flag, settings and admin pages), per-org and per-team sender addresses, and `@aws-sdk/client-sesv2`. Every email goes from the one project sender. Keep the org/team reply-to setting. |
| P0-D | HTML-to-PDF legacy path                       | `packages/lib/server-only/htmltopdf/*`, `apps/graffiti/app/routes/_internal+/[__htmltopdf]+/*`, the htmltopdf branch in `seal-document.handler.ts`             | Make sealing always use the Konva certificate and audit-log renderers. Delete Playwright and Browserless from runtime code (`playwright` stays only in `packages/app-tests`). Remove `NEXT_PRIVATE_BROWSERLESS_URL`, `NEXT_PUBLIC_USE_INTERNAL_URL_BROWSERLESS` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.                                                                                                             |
| P0-E | Signing and conversion                        | `packages/signing/transports/google-cloud.ts`, `packages/lib/server-only/document-conversion/*`, Gotenberg in compose                                      | D6 and D8. Delete the `gcloud-hsm` transport (`@google-cloud/kms`, `@google-cloud/secret-manager`, `NEXT_PRIVATE_SIGNING_TRANSPORT`, the `NEXT_PRIVATE_SIGNING_GCLOUD_*` keys) and DOCX conversion (Gotenberg, `NEXT_PRIVATE_GOTENBERG_*`). Uploads become PDF only, so update the upload UI copy, accepted MIME types and checks. Keep `local` and CSC signing.                                                                                                                                                                                                                 |
| P0-F | Public API, API tokens and support            | `packages/trpc/server/open-api.ts`, `packages/trpc/utils/openapi-fetch-handler.ts`, `apps/graffiti/server/trpc/hono-trpc-open-api.ts`, `apps/graffiti/server/api/download/*`, the `/api/v2*` and CORS wiring in `server/router.ts`, `trpc/server/api-token-router`, `lib/server-only/public-api/*`, `settings.tokens.tsx`, `apiV2RateLimit`, the `openapi` blocks in every `*.types.ts`, `e2e/api/v2/*`; `packages/lib/plain/*`, `submit-support-ticket.ts`, `support-ticket-form.tsx`, `o.$orgUrl.support.tsx`, `SUPPORT_EMAIL` and its users | D12 and D13. **API:** delete `/api/v2`, `/api/v2-beta`, `openapi.json`, the download overrides, CORS, `apiV2RateLimit` and `trpc-to-openapi`. Delete API tokens: the `ApiToken` model, router, lib functions, settings page and the token branch of request auth. Strip `.meta({ openapi })` from every procedure. Delete procedures nothing in the app calls any more. A static scan found about 30, among them `document.create`, `document.createDocumentTemporary`, `document.download*`, `document.getMany`, `envelope.find`, `envelope.getMany`, `envelope.{recipient,field}.{createMany,updateMany}`, `envelope.auditLog.*` and `envelope.certificate.downloadPdf`. Confirm each with a grep of client code and the typecheck, since the scan misses dynamic calls. Before deleting the 18 entries in `e2e/api/v2/`, move any assertion about behavior the app still reaches (placeholder fields on upload, partial-signed download through `/api/files`, TSP recipient grouping, certificate and audit-log access control) into UI- or tRPC-driven specs. **Support:** delete Plain (`@team-plain/typescript-sdk`, `NEXT_PRIVATE_PLAIN_API_KEY`), the support ticket form, page, nav link and tRPC route, and `SUPPORT_EMAIL`. Remove the "contact support" lines from the account-disabled and organisation-limit emails, the quota banner and the report page. The signature disclosure page is legal text: call out that change in the PR for the owner to check. |
| P0-G | Runtime extras                                | `packages/prisma/index.ts` (`readReplicas`, `prismaWithLogging`), `@datadog/pprof`, the logger file sink                                                    | Remove read replicas, query-logging client, pprof, `NEXT_PRIVATE_LOGGER_FILE_PATH`, `NEXT_PRIVATE_DIRECT_DATABASE_URL`.                                                                                                                                                                                                                                                      |
| P0-H | Dead schema                                   | `packages/prisma/schema.prisma`                                                                                                                              | After every other P0 workstream merges: drop models, columns and enum values with no references left. Candidates: `ApiToken`, `TemplateDirectLink`, `EnvelopeType.TEMPLATE` and template-only fields, `EmailTransport`, `EmailDomain`, `OrganisationEmail`, `Envelope.useLegacyFieldInsertion`. Confirm each with `git grep`. Fresh start (D2), so a single new Prisma migration is fine.                                                                                     |
| P0-I | EE license and gates                          | `packages/lib/server-only/license/*`, `packages/lib/types/license.ts`, `admin-license-card.tsx`, `admin-license-status-banner.tsx`, `trpc/server/admin-router/resync-license*`, the license parts of the admin claim forms and `admin+/organisations.$id.tsx`, `e2e/license/*` | D5. Delete `LicenseClient`, `assertLicensedFor`, `hasLicenseFlag`, `TLicenseClaim`, the admin license card, banner and resync route, `LicenseClient.start()` in `server/router.ts`, and `NEXT_PRIVATE_DOCUMENSO_LICENSE_KEY`. In `SUBSCRIPTION_CLAIM_FEATURE_FLAGS` drop `isEnterprise`, so admins can set every claim flag. Remove the `assertLicensedFor('instanceCscSigning')` call (and the `CSC_UNLICENSED` code) from `packages/ee/server-only/signing/csc/transport.ts`; CSC is then gated only by its own env config and the org's claim. Delete both license E2E specs. Leave `packages/ee/LICENSE` and `FEATURES` as they are. |
| P0-J | V1 field insertion (after P0-F)               | `packages/lib/server-only/pdf/{insert-field-in-pdf-v1,legacy-insert-field-in-pdf,get-page-size}.ts`, the V1 branch of `seal-document.handler.ts`, `isLegacy` / `internalVersion === 1` UI branches | X11. With P0-F merged nothing creates V1 envelopes. Delete the V1 and legacy inserters (`@cantoo/pdf-lib`, `@pdf-lib/fontkit`), the `internalVersion === 1` branches in the seal handler and UI, and `useLegacyFieldInsertion` handling. Keep the `internalVersion` column (always 2) so code that checks it still reads correctly. |

**Done when:** all P0 PRs are merged, `pnpm run lint` and the typecheck pass, the E2E suite passes on Node, and `.env.example` lists no removed keys. Track P doesn't have to be done for Phase 1 to start.

---

## Phase 1: Prisma → Drizzle on Postgres (Node)

Goal: replace Prisma, Kysely and the generated zod types with Drizzle, **while still on Node and Postgres**, so the existing E2E suite proves the port. Schema files import from `void/schema-pg` and `void/drizzle-zod`, which are plain re-exports of drizzle and work in Node, so they don't change in Phase 2.

### P1-0 Schema, client and shared types (one agent; blocks P1-1 … P1-8)

Owns `packages/db/` (new; `git mv packages/prisma packages/db`, rename to `@graffiti/db`).

1. Add `void` (X2) and `drizzle-orm` 0.45.x and `pg` to the workspace. Add `drizzle-kit` as a dev dependency for Phase 1 only. If `void/schema-pg` or `void/drizzle-zod` won't load in the Node server build, import from `drizzle-orm/pg-core` and `drizzle-zod` instead, and have P2-0 codemod the imports back to `void/*`.
2. Write the schema in `packages/db/src/schema/*.ts`, one file per domain: `users.ts`, `auth.ts` (Session, Account, Passkey, VerificationToken, PasswordResetToken, AnonymousVerificationToken, until P2-C), `organisations.ts`, `teams.ts`, `envelopes.ts`, `recipients.ts`, `fields.ts`, `documents.ts`, `webhooks.ts`, `admin.ts`, `misc.ts`, plus `index.ts` as a barrel. Import builders from `void/schema-pg`. Translate every model faithfully: same names, nullability, defaults, uniques and indexes.
   - `@id @default(autoincrement())` → `serial().primaryKey()`. `@default(cuid())` → `text().primaryKey().$defaultFn(() => nanoid())`, using the existing `nanoid` dependency.
   - `DateTime` → `timestamp({ precision: 3, mode: 'date' })`. `@updatedAt` → `.$onUpdate(() => new Date())`.
   - Prisma enums → `pgEnum` built from **client-safe** const objects in `packages/db/src/enums.ts`, which keeps the exact Prisma names and values (`export const DocumentStatus = { DRAFT: 'DRAFT', … } as const; export type DocumentStatus = (typeof DocumentStatus)[keyof typeof DocumentStatus];`). `enums.ts` must not import drizzle; client bundles import it.
   - Typed JSON (`/// [DocumentMeta]` from prisma-json-types-generator) → `jsonb().$type<T>()`, with the types moved from `packages/prisma/types/types.d.ts`.
   - Scalar lists (`String[]`, `Role[]`) → `text().array()` or `pgEnum(...).array()`.
   - `Bytes` → a `bytea` `customType`. `BigInt` → `bigint({ mode: 'number' })`.
   - Columns are declared without names. Set `casing: 'snake_case'` in the Drizzle client and in `drizzle.config.ts`. Phase 2 sets the same in `void.config.ts` (`database: { dialect: 'pg', casing: 'snake_case' }`).
3. `packages/db/src/relations.ts`: a `relations()` call for every Prisma relation, so `db.query.<table>.findMany({ with })` covers what `include` did.
4. `packages/db/src/types.ts`: row types named like the Prisma models (`export type Envelope = typeof envelopes.$inferSelect;` for every model), plus the helper types from `packages/prisma/types/*` re-expressed. Call sites then mostly change only an import path.
5. `packages/db/src/zod.ts`: replace every `@graffiti/prisma/generated/zod` export the code uses (72 files) with a `createSelectSchema` / `createInsertSchema` schema from `void/drizzle-zod`, under the **same export names** (`EnvelopeSchema`, `RecipientSchema`, …).
6. `packages/db/src/client.ts`: `export const db = drizzle(pool, { schema, relations, casing: 'snake_case' })` on `drizzle-orm/node-postgres`, plus `export type Db` and `export type Tx`. Export it as `@graffiti/db` (app code) and `@graffiti/db/node` (tests and scripts; it stays on node-postgres after Phase 2).
7. `packages/db/src/errors.ts`: `isUniqueViolation(error)` (pg `23505`), `isForeignKeyViolation(error)` (`23503`) and `isNotFound`, for code that catches `Prisma.PrismaClientKnownRequestError` (`P2002`, `P2025`).
8. Local dev: `drizzle-kit push` against the Docker Postgres. Don't commit migrations in Phase 1; Phase 2 generates the baseline with `void db generate`.
9. Port the seeds in `packages/db/seed/*` to Drizzle so `pnpm run prisma:seed` (renamed `db:seed`) and the E2E seed helpers work.
10. Write the [Prisma → Drizzle cookbook](#prisma--drizzle-cookbook) examples into `packages/db/README.md`, with the real table names, for P1-1 … P1-8 to follow.

**Done when:** `packages/db` typechecks, `drizzle-kit push` creates the full schema on an empty database, the seed runs, and a scratch script can read a seeded envelope with recipients and fields through `db.query`.

### P1-1 … P1-8 Call-site migration (parallel)

Each agent replaces `prisma.*` / `tx.*` calls, `@prisma/client` and `@graffiti/prisma/*` imports, Kysely queries and Prisma error checks in its own files with Drizzle, following the cookbook. Behavior must not change. Counts are files with Prisma calls.

| ID   | Area                         | Files                                                                                                                                                                                                                                                                                       |
| ---- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1-1 | Users and auth               | `packages/auth` (10), `lib/server-only/{user,auth,2fa,profile,external-2fa}` (43)                                                                                                                                                                                                          |
| P1-2 | Organisations and teams      | `lib/server-only/{organisation,team}` (29), `trpc/server/{organisation-router,team-router,enterprise-router}` (45), `packages/ee` (17)                                                                                                                                                     |
| P1-3 | Envelopes and documents      | `lib/server-only/{document,envelope,envelope-item,envelope-attachment,envelope-content,document-meta,document-data,share,folder}` (about 50; `pdf` and `data-content` belong to Track P, which ports their few Prisma calls itself), `trpc/server/{envelope-router,document-router}` (25)                                                                          |
| P1-4 | Recipients and fields        | `lib/server-only/{recipient,field}` (24), `trpc/server/recipient-router` (1)                                                                                                                                                                                                               |
| P1-5 | Admin, settings, webhooks    | `trpc/server/admin-router` (39), `lib/server-only/{admin,site-settings,webhooks,external-2fa,rate-limit,email,subscription,ai}` (about 28), `trpc/server/webhook-router` (2). This includes the 19 Kysely files (analytics and stats). Port them to the Drizzle query builder or `sql` templates; the Postgres SQL stays valid. |
| P1-6 | Jobs                         | `packages/lib/jobs` (26)                                                                                                                                                                                                                                                                     |
| P1-7 | App server and routes        | `apps/graffiti` (15)                                                                                                                                                                                                                                                                           |
| P1-8 | E2E tests                    | `packages/app-tests` (142). Split across two or three agents by top-level `e2e/` folder. Tests import `@graffiti/db/node`.                                                                                                                                                                       |

Also, everywhere: about 660 files import enums or types from `@prisma/client` / `@graffiti/prisma/client`. Before P1-1 … P1-8 start, P1-0 runs one codemod that rewrites those type and enum imports to `@graffiti/db/enums` and `@graffiti/db/types`, so the fan-out only touches query code.

**Done when** (each workstream): no `prisma`, `@prisma/client`, `@graffiti/prisma` or `kysely` import is left in its files; typecheck passes; the E2E specs covering its area pass.

### P1-9 Remove Prisma (one agent, after P1-1 … P1-8)

Delete `prisma`, `@prisma/client`, `prisma-kysely`, `prisma-extension-kysely`, `kysely`, `zod-prisma-types`, `prisma-json-types-generator`, `@prisma/extension-read-replicas`, `schema.prisma`, the 178 migrations, the `prisma:*` scripts and the Prisma Vite config (`prismaClientDir` in `apps/graffiti/vite.config.ts`). Rename the root scripts to `db:*`.

**Done when:** `git grep -i prisma` finds only history and docs that say it was removed, and the full E2E suite passes on Node.

---

## Track P: PDF rendering off native modules (Node, alongside Phase 1)

Goal: every server-side PDF step runs in plain JavaScript, proven on Node with the existing E2E suite, so Phase 2 only has to change where fonts come from.

### How PDF works today (on `main`)

| Step | Code | Libraries |
| ---- | ---- | --------- |
| Upload | `normalizePdf`, `extractPdfPlaceholders` (`{{signature,r1}}` text becomes fields), `insertFormValuesInPdf` | `@libpdf/core` (pure JS) |
| Edit and sign in the browser | pdfjs draws the pages; Konva draws fields and contents on top with the shared renderers in `packages/lib/universal/{field,content}-renderer` | `pdfjs-dist`, `konva` (browser canvas) |
| Send, and partial-signed download | `insertContentsIntoEnvelopeItem` / `files.helpers.ts` → `generatePartialSignedPdf` → `insertPageOverlays` | as for seal |
| Seal (`internal.seal-document` job) | Load, flatten, upgrade to PDF 1.7 (`@libpdf/core`). Certificate and audit-log pages: `render-certificate.ts` (836 lines) and `render-audit-logs.ts` (707) draw Konva stages on skia-canvas, which writes PDF. Fields: per page, `insertFieldInPDFV2` draws the **same universal renderers** on a Konva stage over skia-canvas, `canvas.toBuffer('pdf')` makes a one-page vector PDF, and `insertPageOverlays` embeds it over the original page with rotation handled. Rejection stamp, flatten, then `signPdf` (P12 signer, optional TSA timestamp and LTV) | `konva`, `@documenso/skia-canvas` (native), `@libpdf/core` |
| TSP/CSC (AES/QES) signing | `packages/ee/server-only/signing/csc/render-overlay.ts` calls `insertFieldInPDFV2` per recipient | as for seal |
| AI field detection | `pdf-to-images.ts` rasterizes pages with pdfjs on skia-canvas; `sharp` resizes | native |
| Images | `sharp` for avatars, branding logos, content-image normalization, the certificate's QR code (SVG → PNG) | native |

The only native piece in sealing is skia-canvas, used as the drawing surface Konva paints on. The server draws just six Konva node types: `Text`, `Group`, `Rect`, `Image`, `Line`, `Circle`. It uses no filters, shadows or blend modes, and the one `.cache()` call is browser-only.

### Steps

Owns: `packages/pdf-canvas` (new), `packages/lib/server-only/{pdf,konva,data-content}/`, `packages/lib/server-only/ai/pdf-to-images.ts`, `packages/lib/utils/{skia-konva.ts,images/svg-to-png.ts}`, the server-only branches in `packages/lib/universal/{field,content}-renderer`, the AI detect request in the editor UI, and new specs and scripts under `packages/app-tests`. Starts after P0-0 and P0-J (fewer files: no V1 inserters). Merges before P2-0.

1. **`@graffiti/pdf-canvas`.** A `Canvas` / `Image` / 2D-context implementation covering what Konva calls for those six node types: `save`/`restore`, `setTransform`/`transform`/`translate`/`scale`/`rotate`, path building (`beginPath`, `moveTo`, `lineTo`, `bezierCurveTo`, `quadraticCurveTo`, `arc`, `arcTo`, `rect`, `closePath`), `fill`/`stroke`/`clip`, `fillStyle`/`strokeStyle` (CSS colors), `lineWidth`/`lineCap`/`lineJoin`/`setLineDash`, `globalAlpha`, `font`/`textAlign`/`textBaseline`/`fillText`/`measureText`, `drawImage`, `clearRect`. It records calls, then `toPdfBytes(canvas)` writes a one-page PDF with `@libpdf/core` (y-axis flip, ExtGState for alpha, `embedPng`/`embedJpeg`, `embedFont` with subsetting). Unsupported calls **throw**, so gaps show up in tests instead of silently drawing nothing. Hit-canvas contexts (Konva's second canvas per layer) record nothing.
2. **Text.** Parse `ctx.font`; pick the face per glyph down the family list (Inter or Caveat, then Noto Sans, then the Japanese, Chinese and Korean Noto faces), the way skia's `FontLibrary` falls back today. `measureText` returns `width` and the `actualBoundingBox*` / `fontBoundingBox*` metrics from the font's tables, because Konva positions text with them. Fonts come from a `FontSource` passed in: on Node it reads `public/fonts`, in the Worker (P2-G) it fetches static assets. A face loads only when a run needs it, so the 9–10 MB CJK files load only for CJK text.
3. **Swap the backend.** Replace `konva/skia-backend.ts` with `konva/pdf-backend.ts`, which points `Konva.Util.createCanvasElement` / `createImageElement` at pdf-canvas. `insertFieldInPDFV2` returns `toPdfBytes(layer canvas)`; `insertPageOverlays` doesn't change. The universal renderers' "Node.js with skia-canvas" image branches and `load-content-images.ts` build pdf-canvas `Image`s from bytes. Content images are PNG or JPEG only: `normalizeImage` converts WebP to PNG on upload, since PDF can't embed WebP.
4. **Certificate and audit log.** Same backend. Draw the QR code as vector squares from `uqr`'s `encode()` matrix, dropping `svgToPng`. Load logo and icon images through imports, not `fs`.
5. **AI page images.** The editor renders the pages with the pdfjs it already loads (`use-page-renderer.ts`), at the size the detector wants, and uploads them with the detect request. Delete `pdf-to-images.ts`.
6. **Parity check.** Before deleting skia, a script in `packages/app-tests/scripts/` renders a fixed set of reference envelopes through both backends: every field type, every content type, pages rotated 0/90/180/270, CJK and overflowing text, opacity, a rejection stamp, a certificate and an audit log. It rasterizes both outputs at 2× with pdfjs and `@napi-rs/canvas` (dev-only, already used by `fixtures/pdf-pixels.ts`) and reports the per-page pixel difference. Commit the skia outputs as golden files, and add an E2E spec that compares fresh output against them within a tolerance the coordinator signs off on.
7. Delete `@documenso/skia-canvas`, `konva/skia-backend.ts`, `utils/skia-konva.ts`, `ensureFontLibrary` and `svg-to-png.ts`. `pdfjs-dist` stays for the browser only.

**Done when:** the parity report is within tolerance; the PDF E2E specs pass on Node (`envelope-alignment`, `envelope-content-alignment`, `envelope-overflow`, `envelope-sealed-content-rendering`, `envelope-contents-inserted-on-send`, `envelope-seal-inserts-contents-once`, `cert-page-dimensions`, `include-document-certificate`, `form-flattening`, `envelope-contents-tsp-anchors-on-send`, and the specs P0-F moved out of `e2e/api/v2/` for partial-signed download and TSP recipient grouping); and no server package imports `skia-canvas` or server-side `pdfjs-dist`.

**Fallback**, decided by the coordinator and recorded in `docs/decisions.md`: if a primitive can't reach parity, keep today's skia renderer and run it in a Void Sandbox (`guide/sandboxes.md`). That needs Containers on `api.mdong.fyi`, an image the owner pushes as a digest-pinned `platformImage`, and Docker for local dev, and it adds container cold starts to send and download.

---

## Phase 2: Become a Void app (integration branch `void-migration`)

### P2-0 Scaffold and spikes (one agent; blocks the rest)

Read: `guide/quickstart.md`, `reference/structure.md`, `reference/config.md`, `guide/pages-routing/overview.md`, `guide/pages-routing/layouts.md`, `guide/server-routing.md`, `guide/env-vars.md`, `guide/database/postgresql.md`, `guide/auth.md`, `reference/cloudflare-platform-support.md`.

1. (`apps/graffiti` already exists from P0-0.) Add `void` and `@void/react` (X2). Remove `@react-router/*`, `hono-react-router-adapter`, `@hono/node-server`, `@hono/vite-dev-server`, rollup and its config, `server/main.js`, `react-router.config.ts`, `entry.server.tsx` and `entry.client.tsx`.
2. Run `void init` in `apps/graffiti` (React, existing project). Let it inject the Void block into `AGENTS.md`, as in gravity's root `AGENTS.md`.
3. `void.config.ts`: `database: { dialect: 'pg', casing: 'snake_case' }`, `head` (title template, icons, the theme script from `root.tsx`), and `worker.compatibility_date` / `compatibility_flags` copied from gravity's `APP_COMPATIBILITY_*`, including `nodejs_compat` and the `VOID-WORKAROUND(prerender-nodejs-compat)` comment. Add `cloudflare.images: { binding: 'IMAGES' }`.
4. `vite.config.ts`: `voidPlugin()` with React pages (`@void/react`, `react: { compiler: true }`), Tailwind/PostCSS, and the pdfjs `cmaps` static copy. (Lingui is already gone from `main`.)
5. `tsconfig.json`: extend `../../tsconfig.base.json` and `./.void/tsconfig.json`, and include `auth.ts`, `env.ts`, `db`, `pages`, `routes`, `middleware`, `crons`, `workflows` and `src` (gravity's `tsconfig.json`).
6. `db/schema.ts`: `export * from '@graffiti/db/schema';`. Make `@graffiti/db`'s `db` export `export { db } from 'void/db'` (keep `@graffiti/db/node` on node-postgres for tests and scripts). Every package that imports `void/*` gets `void` in `peerDependencies`. Void refuses to load `void/db` from a package that doesn't declare it.
7. `.env` (local only, never committed): `DATABASE_URL` for the Docker Postgres. Run `void db generate` to produce the **baseline migration** in `db/migrations/`, then `void db migrate` and `void db seed` (port the seed to `db/seed.ts` with `defineSeed`).
8. `env.ts`: declare every key the app still reads (see P2-I). `packages/lib/utils/env.ts` keeps its `env(key)` signature for now, implemented over `void/env` with old names mapped to new ones, so nothing else changes yet. P2-I removes the shim.
9. `auth.ts`: `defineAuth(({ defaults }) => ({ ...defaults, advanced: { ...defaults.advanced, database: { generateId: 'serial' } } }))`, with no plugins yet (P2-C adds them).
10. A minimal `pages/layout.tsx` and `pages/index.tsx` that renders, plus `pages/_error.tsx` and `pages/_not-found.tsx`.
11. **Spikes.** Each gets a throwaway branch and a written result in `apps/graffiti/docs/decisions.md` (pass/fail, what was done, which workaround if any). The coordinator re-plans any workstream whose spike fails.
    - S1: `@graffiti/db` tables that reference Better Auth's `userTable` work in `vp dev`, `vp build` and `void db generate`. Try the `@auth-schema` alias first, with a `paths` entry in the package tsconfig. Fallback: import `.void/better-auth-schema.ts` by relative path from the app, as gravity's `db/schema.ts` does.
    - S2: Fonts in the Worker: a `FontSource` that fetches `public/fonts/*` from static assets loads Inter and one CJK face, and pdf-canvas embeds them, without going over the 128 MB isolate. Record peak memory for the CJK case.
    - S3: tRPC's `fetchRequestHandler` mounted at `routes/api/trpc/[...path].ts` serves queries, mutations and batched requests in `vp dev`, with the session from `void/auth` in its context.
    - S4: `@libpdf/core` load, flatten, merge and P12 signing (with TSA and LTV fetches), and `node:crypto` (including `X509Certificate` used by `cert-status.ts`), run in workerd on a real document. `@libpdf/core` is pure JS (noble, pkijs, pako), so this is expected to pass.
    - S5: The P3-T pattern works for one small router (for example `folder`): reads move to a page loader, form mutations to `definePageAction`, and one editor-style call to a `routes/api/*` handler with `defineHandler.withValidator` and the router's existing zod schemas, called with typed `fetch` from `void/client`. `AppError` codes map to HTTP statuses, and dates survive serialization (`guide/type-safety.md#serialization`). Throwaway branch; record the result.
    - S6: Track P's parity script, pointed at `vp dev`, seals the reference envelopes in workerd. The output matches the Node output within the parity tolerance, and the seal of a 20-page document with CJK text stays inside the plan's CPU and memory limits.
    - S7: `void/ai` (or the `cloudflare.ai` binding with the AI SDK's Workers AI provider) can call a Gemini model through AI Gateway with the page images the browser uploads, and return JSON matching `detect-fields/schema.ts`.
    - S8: `auth.ts` with `twoFactor`, `passkey`, `sso`, `admin`, `captcha` and `genericOAuth` loads under `void/auth` on Postgres with serial IDs, and `void db generate` writes their tables.
    - S9: Worker bundle size after the scaffold is under the platform plan's limit.
    - S10: The webhook SSRF guard (`assert-webhook-url.ts` uses `node:dns/promises`) works in workerd, or is replaced (see P2-F step 4). It covers both webhooks and external 2FA endpoints.

**Done when:** `vp dev` serves the layout and index, `void db status` shows the baseline applied locally, and every spike has a recorded result.

### P2-A Pages port (fan-out)

Read: `guide/pages-routing/{overview,loaders,actions-and-forms,layouts,head,errors,islands}.md`, gravity's `pages/`.

Mapping rules:

| React Router                                                            | Void pages                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `_authenticated+/t.$teamUrl+/documents.$id._index.tsx`                  | `pages/t/[teamUrl]/documents/[id]/index.tsx` + `index.server.ts`                                                                                                                                                                                                           |
| Pathless `_authenticated+`, `_unauthenticated+`, `_recipient+`, `_share+`, `_profile+` | Route groups `(authenticated)`, `(unauthenticated)`, … with their own `layout.tsx` (use named layouts if a group can't hold one; see `layouts.md`)                                                                                                    |
| `loader`                                                                | `export const loader = defineHandler(...)` in `.server.ts`; `export type Props = InferProps<typeof loader>`                                                                                                                                                                |
| `action`                                                                | `definePageAction` / named actions. Most mutations go through tRPC and stay there until P3-T.                                                                                                                                                                                       |
| `redirect()` in a loader                                                | Throw a redirect (`integrations/hono.md#redirects`)                                                                                                                                                                                                                         |
| Auth guard in `_authenticated+/_layout.tsx`                             | Global middleware by path prefix (P2-B `02.sections.ts`) **and** a check in each loader and action. A `_middleware` file under `pages/` never protects a page.                                                                                                              |
| `Link`, `useParams`, `useNavigation`                                    | Same names from `@void/react`                                                                                                                                                                                                                                              |
| `useNavigate`, `useRevalidator`                                         | `useRouter()` from `@void/react` (navigate / refresh)                                                                                                                                                                                                                      |
| `useSearchParams`, `nuqs` (23 files)                                    | `usePageQuery()` from `@void/react`; remove `nuqs`                                                                                                                                                                                                                         |
| `Outlet`                                                                | `children` of `layout.tsx`                                                                                                                                                                                                                                                 |
| `meta`                                                                  | `head` export or `useHead()`                                                                                                                                                                                                                                               |
| Root loader data, `useRouteLoaderData('root')`                          | `layout.server.ts` shared data and `useShared()`: session user, organisations and teams, locale, theme, public config, banner                                                                                                                                              |
| `remix-themes`                                                          | A theme cookie read in `layout.server.ts`, plus an inline script in `head` (gravity's `colorSchemeScript` is the pattern)                                                                                                                                                  |
| Client-only widgets (PDF viewer, Konva editor)                          | `ssr = false` on the page, or lazy components (`overview.md#lazy-components`)                                                                                                                                                                                              |

Before the fan-out, one agent (P2-A0) ports `root.tsx` to `pages/layout.tsx` + `layout.server.ts`, adds the error and not-found pages, and codemods the `react-router` imports in shared components (`packages/ui`, `apps/graffiti/app/components`, 196 files) to `@void/react`. The page groups then go in parallel:

| ID   | Group                                                                                                                         | Notes                                                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| P2-A1 | `(unauthenticated)`: signin, signup, forgot/reset password, verify-email, check-email, unverified-account, org SSO signin, invites, team email verify | Pairs with P2-C. Forms call `auth` from `void/client`.      |
| P2-A2 | `(recipient)`: `sign/[token]/*`, `report/[token]`; share and public profile pages                                             | Public pages. Keep the CSP strict.                          |
| P2-A3 | Team home, documents list, document detail, edit and logs                                                                     | The heaviest client code (envelope editor).                 |
| P2-A4 | `settings/*` (profile, security, sessions, passkeys, linked accounts, activity, organisations)                                | Security pages call Better Auth client APIs (P2-C).         |
| P2-A5 | `o/[orgUrl]/*` (org home and settings)                                                                                        |                                                             |
| P2-A6 | `t/[teamUrl]/settings*`                                                                                                       |                                                             |
| P2-A7 | `admin/*` (24 routes)                                                                                                         | Admin role check in middleware and loaders.                 |

Prefetch on hover, as gravity does, so loaders must have no side effects.

**Done when:** every route in `apps/graffiti/app/routes` (on `main`) has a Void page or route at the same URL, `app/routes` is deleted, and the E2E specs for that group pass against `vp dev`.

### P2-B Server routes and middleware

Read: `guide/server-routing.md`, `integrations/hono.md`, `guide/pages-routing/content-security-policy.md`, `guide/request-state.md`, gravity's `middleware/`.

Split `apps/graffiti/server/router.ts` into Void files:

| Today                                                         | After                                                                                                                                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contextStorage()` + `appContext` (request metadata, session) | `middleware/00.request-metadata.ts` (IP from `cf-connecting-ip`, user agent, into a `requestLocal`); `middleware/01.current-user.ts` (`getUser()`, preferred team)        |
| `securityHeadersMiddleware` (CSP nonce)                       | `middleware/00.content-policy.ts` on Void's CSP support (`useNonce()` in pages)                                                                                         |
| `csrfMiddleware` on cookie-auth API paths                     | `middleware/00.same-site.ts`: an Origin check on non-GET `/api/trpc`, `/api/files`, `/api/ai` (gravity's `00.same-site.ts`). `/api/auth` is Better Auth's.  |
| `appMiddleware` (RR7 app middleware)                          | `middleware/02.sections.ts`: section guards (`requireAuth(c, { throwRedirect: '/signin' })`, admin role for `/admin`) plus whatever else `app/middleware` did            |
| `requestId()` + pino child logger                             | `void/log` (P2-J); request id from `cf-ray`, as in gravity's `00.ray.ts`                                                                                                 |
| Rate-limit middlewares                                        | Per-route `defineHandler(rateLimit, handler)` or directory `_middleware.ts` under `routes/api/*` (P2-H owns the limiter)                                                  |
| `/api/trpc/*`                                                 | `routes/api/trpc/[...path].ts` (`fetchRequestHandler`, tRPC context from `getSession()`)                                                                                |
| `/api/files`, `/api/ai`, `/api/csc`                           | `routes/api/files/*` (P2-D), `routes/api/ai/*` (P2-K), `routes/api/csc/[...path].ts` (mount the existing Hono sub-app)                                                  |
| `/api/jobs/*`                                                 | Deleted (P2-F)                                                                                                                                                          |
| `app/routes/api+/*` (avatar, branding logos, health, locale, theme, limits, preferred-team, user-preferences, certificate-status) | `routes/api/*.ts` with the same URLs. `webhook.trigger.ts` is a leftover with no callers (its own comment says to delete it after deployment), so delete it and `webhooks/trigger/handler.ts` instead of porting them. |
| Startup side effects (`jobsClient.startCron()`, service-account migrations; `LicenseClient.start()` is gone with P0-I) | Deleted. Cron jobs move to `crons/` (P2-F), and service accounts to `db/seed.ts` plus a data migration (`void gen migration`) |
| `NEXT_PUBLIC_BASE_PATH`                                       | Dropped. Void serves at the domain root.                                                                                                                                |

**Done when:** `apps/graffiti/server/` is gone, every `/api/*` URL that survived P0-F answers as before, and the tRPC, files and AI E2E specs pass.

### P2-C Auth → `void/auth`

Read: `guide/auth.md` (all of it), `reference/api/auth.md`, Better Auth's docs for each plugin used.

1. `auth.ts`. Keep `...defaults` and `...defaults.emailAndPassword`, which hold Void's password hashing (D2: no bcrypt compatibility needed).
   - `emailAndPassword`: `requireEmailVerification`, `sendVerificationEmail` and `sendResetPassword` send the existing React Email templates through P2-E. `disableSignUp` comes from env (`DISABLE_SIGNUP`, `DISABLE_EMAIL_PASSWORD_SIGNUP`).
   - `socialProviders`: `google` and `microsoft` (`AUTH_GOOGLE_*`, `AUTH_MICROSOFT_*`, per `reference/config.md#auth`), each with `disableSignUp` from env. Generic OIDC goes through `genericOAuth` (well-known URL, client ID and secret, prompt, provider label).
   - `user.additionalFields`: `signature`, `avatarImageId`, `lastSignedIn`, `source`.
   - Plugins: `admin()` (`role` replaces `roles: Role[]`, `banned` replaces `disabled`), `twoFactor()` (TOTP and backup codes), `passkey()`, `sso()` (per-organisation OIDC, which replaces `OrganisationAuthenticationPortal` and its callback routes), `captcha({ provider: 'cloudflare-turnstile' })` on sign-up and sign-in.
   - `databaseHooks` / `hooks.after`: write `UserSecurityAuditLog` rows (sign-in, sign-out, password change, 2FA and passkey changes), enforce `ALLOWED_SIGNUP_DOMAINS`, and update `lastSignedIn`.
   - `rateLimit: { storage: 'database' }` (X6), plus the trusted-key rule from `guide/auth.md#proxies-and-end-to-end-tests` so E2E runs aren't throttled.
   - `advanced.database.generateId: 'serial'` (X10).
2. Schema: delete Documenso's `User`, `Session`, `Account`, `Passkey`, `VerificationToken` and `PasswordResetToken` tables from `@graffiti/db` and point every foreign key at Better Auth's `userTable` (spike S1). Keep `VerificationToken` only for non-auth uses (team email verification, organisation invites) under a new name, if those flows still need it. Run `void db generate` and review the migration.
3. Server: replace `getSession` / `getOptionalSession` in `packages/auth`, the tRPC context, loaders and the `/api/files` and `/api/ai` handlers with `getSession()` / `getUser()` / `requireAuth()` from `void/auth`, and `getAuth(c).api` for server-side calls (admin create user, revoke sessions, unlink accounts).
4. Client: replace `packages/auth/client` with `auth` from `void/client`, in the sign-in, sign-up, 2FA, passkey, sessions and linked-accounts UIs.
5. **Recipient step-up auth** (document action auth: ACCOUNT, PASSKEY, TWO_FACTOR_AUTH). Check whether Better Auth's `twoFactor` and `passkey` server APIs can verify a code or assertion for the signed-in user **without** changing the session. If they can't, keep Documenso's verifiers but read the plugin tables (TOTP secret decrypted with Better Auth's key; passkey public keys). Record which way it went in `docs/decisions.md`.
6. Delete `packages/auth`, `arctic`, `@oslojs/*`, `oslo`, `@simplewebauthn/*`, `@node-rs/bcrypt`, `packages/lib/server-only/{auth/hash.ts,captcha}`, `NEXTAUTH_SECRET` and the old OAuth env keys. Void creates `BETTER_AUTH_SECRET` on deploy.

**Done when:** sign-up with email verification, sign-in, sign-out, password reset, Google/Microsoft/OIDC sign-in (against a dev OIDC provider), org SSO, 2FA enroll and sign-in, passkey enroll and sign-in, session revoke, admin create, disable and enable user, and recipient step-up all pass in E2E.

### P2-D Storage → R2

Read: `guide/storage.md`.

1. `R2StorageProvider` on `storage` from `void/storage`, implementing `uploadFile`, `deleteFile` and reads. Drop the presign methods from the `StorageProvider` interface.
2. Uploads: the browser posts the file to `routes/api/files/upload.ts` (session auth, size limit from `DOCUMENT_SIZE_UPLOAD_LIMIT`, key chosen by the server). Downloads: `routes/api/files/[token].ts`, where the token is short-lived, HMAC-signed with the existing `encryptSecondaryData`, and bound to a key. Serve with `X-Content-Type-Options: nosniff` and `Content-Disposition: attachment` (Void's guidance), except where the in-app PDF viewer needs inline display.
3. `DocumentData`: one storage type (an object key). Delete the `BYTES` / `BYTES_64` handling, `NEXT_PUBLIC_UPLOAD_TRANSPORT` and all `NEXT_PRIVATE_UPLOAD_*` keys. Avatar images and branding logos also move from DB columns to R2 keys.
4. Delete `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` and `@aws-sdk/cloudfront-signer`.

**Done when:** upload, view, download, sign, seal and download-signed work end to end against `vp dev`, with files in local R2.

### P2-E Email → `void/email`

Read: `guide/email/{sending,domains}.md`, `guide/testing.md#email`.

1. Rewrite `packages/email/mailer.ts` as `sendMail({ to, subject, react, attachments, replyTo, from })`. It renders with the existing `render.tsx` to `html` and `text`, calls `sendEmail`, and **throws an `AppError` when `result.ok` is false**, so the Workflow step retries. Pass `idempotencyKey` (job instance id + step key + recipient). The platform deduplicates on it for 30 days.
2. Attachments: `sendEmail` caps the encoded message at 5 MiB. When a completed-document PDF won't fit, send a signed download link (P2-D) instead of the attachment.
3. Senders: default `from` is the project's sender on the registered domain (P3). The per-org custom sender is gone (P0-C); org reply-to stays.
4. Delete `nodemailer`, `@documenso/nodemailer-resend`, `resend`, the `NEXT_PRIVATE_SMTP_*` keys and Inbucket from compose.
5. E2E: replace Inbucket API reads with the Void dev inbox (`/__void/inbox` with the `x-void-dev-trigger` token from `.void/dev-trigger-token`).

**Done when:** every email-sending job sends through `void/email` in dev (visible in the dev inbox), and the email E2E specs pass.

### P2-F Jobs → Workflows and crons

Read: `guide/workflows.md`, `reference/api/workflows.md`, `guide/jobs.md`, `guide/queues.md`.

1. `workflows/run-job.ts`: `defineWorkflow({ params: z.object({ name, payload, jobId }), run })`. It looks up the job definition by `name`, validates `payload` with the definition's `trigger.schema`, and runs `handler({ payload, io })` with:
   - `io.runTask(key, fn)` → `step.do(key, fn)`
   - `io.wait(key, ms)` → `step.sleep(key, ms)`, which finally makes `wait` work
   - `io.triggerJob(key, options)` → `step.do(key, () => RunJob.create({ id: options.id ?? deterministicId, params }))`
   - `io.logger` → `void/log`
2. A `VoidJobProvider` implements `BaseJobProvider`: `triggerJob(options)` → `RunJob.create({ id: options.id, params })`. A repeated id is a duplicate and is treated as success. `getApiHandler` and `startCron` are removed from the interface.
3. One file in `crons/` per cron job (`expire-recipients-sweep`, `seal-document-sweep`, `send-signing-reminders-sweep`, `cleanup-rate-limits`, `cleanup-admin-rule-matches`), each starting `RunJob` with id `<job>:<scheduledTime>`. A scheduled run can arrive twice, and the id makes the second one do nothing. `sync-email-domains` is deleted with P0-C.
4. `execute-webhook`: keep it as a job; its HTTP call becomes a `step.do` with retries. `triggerWebhook` keeps starting one job per registered webhook. External 2FA code delivery goes through the same signed v2 request. Re-check the SSRF guard for Workers (spike S10). If `node:dns` isn't available, rely on Workers' refusal to reach private addresses **only after** confirming that refusal in a test, and record it in `SECURITY.md`.
5. Delete `local.ts`, the parts of `client/_internal/*` that only the old providers used, `/api/jobs`, the `BackgroundJob` and `BackgroundJobTask` tables, `cron-parser`, and `NEXT_PRIVATE_INTERNAL_WEBAPP_URL`.
6. Seal jobs: rendering and signing are pure JS in the Worker (Track P). Make every heavy operation its own `step.do` (per envelope item: overlay and certificate, then sign, then store) and return small results from steps (storage keys, not PDF bytes), since step results are persisted. Set `worker.limits.cpu_ms` only within the platform plan, using S6's measurements.

**Done when:** sending a document, signing it, sealing, reminders and expiry all run through Workflows in dev, crons fire through the dev trigger (`/__void/scheduled`), and the jobs E2E specs pass.

### P2-G PDF rendering and images

Read: `guide/images.md`, `guide/og-images.md`, `guide/image-generation.md`, Track P.

Track P already made PDF rendering pure JS. This workstream moves what's left onto Worker APIs.

1. Fonts: the Worker `FontSource` from spike S2 fetches `public/fonts/*` through static assets and caches the parsed faces per isolate. Fonts are never bundled into the Worker (the CJK files alone are about 29 MB).
2. Images: avatars, branding logos and content-image normalization (`normalize-image.ts`: re-encode, strip metadata, auto-rotate, WebP → PNG, pixel limit) use the Images binding (`c.env.IMAGES`: `info()` for format and size, `transform()` and `output()`). Delete `sharp`.
3. OG share image: replace satori with `renderOgImage` from `void/image`. That uses Browser Run, which counts toward the platform's monthly browser time.
4. Add a lint rule (an oxlint `no-restricted-imports` entry) that refuses `sharp`, `skia-canvas`, `@napi-rs/canvas` and `pdfjs-dist/legacy` outside `packages/app-tests`, and `konva` outside client code, `packages/lib/universal` and the pdf backend.

**Done when:** Track P's parity spec passes against `vp dev`, certificates and audit logs download, avatars, logos and content images upload and display, the OG image renders, and no native module is in the Worker bundle.

### P2-H KV, caches and rate limits

Read: `guide/kv.md`.

1. Site settings (banner and the like): a cache in `kv` with `ttl: 60`, deleted on every admin write.
2. Rate limits: keep the bucketed Postgres limiter (`.agents/plans/smooth-coral-earth-database-rate-limiting.md`). Expose it as Hono middleware usable from `routes/api/*`. Bypass with `DANGEROUS_BYPASS_RATE_LIMITS` only in dev and test.
3. Add KV only where a value is read far more than it's written and about 60 s of staleness is harmless. Never use it for counters or anything that needs read-your-write.

### P2-I Env cleanup

Read: `guide/env-vars.md`, `reference/api/env.md`, gravity's `apps/gravity/env.ts`.

1. Every key in `env.ts` gets a validator and a one-line comment. Names drop the `NEXT_PRIVATE_` / `NEXT_PUBLIC_` prefixes (for example `ENCRYPTION_KEY`, `ENCRYPTION_SECONDARY_KEY`, `APP_URL`, `SIGNING_P12_BASE64`, `SIGNING_PASSPHRASE`, `TURNSTILE_SECRET_KEY`, the feature toggles). Keys deleted by Phase 0 and Phase 2 workstreams don't come back.
2. Client values: build-time ones become `VITE_*` (for example `VITE_TURNSTILE_SITE_KEY`, `VITE_DOCUMENT_SIZE_UPLOAD_LIMIT`). Runtime toggles the UI reads (signup and sign-in switches) come from `layout.server.ts` shared data. Delete `window.__ENV__`.
3. Codemod every `env('NEXT_…')` and `process.env.…` call to `env.KEY` from `void/env`. Server-only reads go in `.server.ts` / server modules (Void rejects server secrets in files that also hold browser components). Delete the `env()` shim, `dotenv`, `dotenv-cli`, the `with:env` scripts, `.env.example` and `packages/tsconfig/process-env.d.ts`.

### P2-J Logging

Replace `packages/lib/utils/logger.ts` (pino) with a thin wrapper over `logger` from `void/log`, keeping the call shape (`logger.info({ … }, 'message')` or whatever the 126 call sites use) so call sites don't change, then delete `pino` and `pino-pretty`. Production logs are read with `void project logs`.

### P2-K AI → `void/ai`

Following spike S7, replace `packages/lib/server-only/ai/google.ts` (Vertex) with `void/ai`, either `ai.run('<gateway gemini model>', …)` parsed with the existing zod schemas, or the AI SDK on the `cloudflare.ai` binding. Page images come from the browser (Track P step 5). Handle `UsageLimit` from `void/limits` as a 429 in `routes/api/ai/*`. Delete `@ai-sdk/google-vertex` and the `GOOGLE_VERTEX_*` keys.

### P2-L Signing

Following spike S4: the local transport reads the P12 from `SIGNING_P12_BASE64` and `SIGNING_PASSPHRASE` (no `fs`, no `example/cert.p12` fallback outside dev). CSC stays (HTTP), and so does TSA (`fetch`). If `P12Signer` fails in workerd, import the key from the P12 into WebCrypto and sign with `@libpdf/core`'s `CryptoKeySigner`, tagged `VOID-WORKAROUND(p12-signer)`. P4-2 states that the owner provides the production certificate. A self-signed one works, but PDF readers then show the signature as untrusted.

### P2-M Tests

Read: `guide/testing.md`.

1. Playwright `webServer`: `vp dev` in `apps/graffiti` on a fixed port. Keep `CI=true`. The database is the Docker Postgres, migrated and seeded with `void db migrate` and `void db seed`. Test helpers use `@graffiti/db/node`.
2. Email assertions read the Void dev inbox. Crons are triggered through `/__void/scheduled`. Workflows run locally in the dev server.
3. Unit tests (`vp test`) cover pure functions only. Code that touches bindings is covered by E2E, per `AGENTS.md`, or by `createTestEnv` / `createEmailTestHarness` from `void/testing` and `void/email/testing` where a real local binding replaces a mock.
4. Update `AGENTS.md`'s commands: `vp dev`, `vp check`, `vp test`, and the single-spec E2E command.

### P2-Z Integration (one agent, last)

Merge every workstream into `void-migration`. Run `vp check`, `vp test` and the **full** E2E suite against `vp dev`, and run `vp build`. Then `knip` (add it as gravity has it), delete dead code, and confirm `git grep` finds none of: `prisma`, `nodemailer`, `inngest`, `bullmq`, `ioredis`, `@aws-sdk`, `@azure`, `@google-cloud`, `sharp`, `skia-canvas`, `@cantoo/pdf-lib`, `LicenseClient`, `trpc-to-openapi`, `ApiToken`, `@team-plain`, `SUPPORT_EMAIL`, `@documenso/` outside `apps/docs`, `playwright` and `@napi-rs/canvas` outside `packages/app-tests`, `react-router`, `pino`, `dotenv`, `NEXT_PRIVATE_` or `NEXT_PUBLIC_`. Open the PR from `void-migration` to `main`.

**Phase 2 is done when** that PR is green and merged.

---

## Phase 3: Gravity alignment and cleanup

Runs on `main` after the `void-migration` merge and before any deploy. Each workstream merges through its own PR with `vp check`, `vp test` and its E2E specs passing against `vp dev`.

Required:

- Delete `docker/` except `docker/development/compose.yml` (Postgres only, for local dev), plus `Dockerfile*`, `docker/*.sh`, `start.sh` and the scripts in `scripts/` that only served Docker or Node.
- Rewrite `ARCHITECTURE.md`, `README.md` and `CONTRIBUTING.md` for the Void stack. Add `apps/graffiti/AGENTS.md` (app rules) and `apps/graffiti/SECURITY.md` (auth, CSP, file serving, SSRF, secrets).
- Root `AGENTS.md`: keep the Void block. Add the `VOID-WORKAROUND(<slug>)` rule, "never deploy without the owner's go-ahead", and "read `node_modules/void/docs` before working with Void".
- `.vite-hooks` / pre-commit: run `vp check`.

### P3-L Remove legacy compatibility (required, before P3-T)

graffiti starts with an empty database (D2) and has no public API (D12), so nothing needs the code that keeps old Documenso data, URLs and API clients working. Remove all of it. P3-L goes before P3-T so P3-T ports only the shapes that stay.

L1 and L2 go in order, since they share the send, sign and seal code. L3 to L6 can run in parallel after L2. Each PR deletes the code, its env keys, schema columns (in a migration from `void db generate`), seed values, tests that cover only the legacy path, and docs. Nothing is deployed yet, so these migrations run only against local and test databases.

| PR | Removes | Where |
| -- | ------- | ----- |
| L1 | **Secondary IDs**, the numeric document and template IDs (`document_123`). Switch every caller of `legacyDocumentId` to the envelope ID: job payloads (`internal.seal-document`, the signing-request, recipient-signed and cancelled emails), search result paths and the CSC signing flow. Delete the numeric-ID redirects on the document and template pages, the admin `document_` search, the "Document ID (Legacy)" row, the `Counter` table, `increment-id.ts`, the `map…SecondaryId…` helpers, `extractLegacyIds`, `ZDocumentIdSchema` / `ZTemplateIdSchema` and the `secondaryId` column. Also delete the response shapes that exist to carry those IDs: `LegacyDocumentSchema` (`document-legacy-schema.ts`), the "Backwards compatibility" fields in `types/{document,recipient,field}.ts` (such as `documentDataId: ''`), `mapRecipientToLegacyRecipient`, `mapFieldToLegacyField`, and the empty "Deprecated endpoints" block in the document router. | `utils/{envelope,document,recipients,fields}.ts`, `universal/id.ts`, `server-only/document/*`, `server-only/envelope/{increment-id,create-envelope,duplicate-envelope}.ts`, `server-only/admin/admin-{find-documents,global-search}.ts`, `ee/server-only/signing/csc/execute-tsp-sign.ts`, the document pages |
| L2 | **V1 envelopes.** P0-J stopped creating them; remove what still reads them. That's every `internalVersion` branch (V2 becomes the only path), the V1 signing page (`document-signing-page-view-v1.tsx`) and `utils/legacy-field-signing.ts`, the legacy gate in the download dialogs and `files.helpers.ts`, `AppErrorCode.ENVELOPE_LEGACY`, the `allowLegacyEnvelopes` claim flag and its seed value, and the `internalVersion` column. | about 30 files: `git grep -l internalVersion` |
| L3 | **The v1 webhook format.** Webhooks stay (X8), with one format. Team webhooks from the settings UI move from v1 (raw secret header, `eventTriggers` enum) to v2 (signed Standard Webhooks requests, dot-delimited `events`), which external 2FA endpoints already use. Payloads carry envelope IDs only, with no legacy `documentId` / `templateId` fields in `webhook-payload.ts`. Drop `Webhook.version`, `Webhook.eventTriggers` and the `WebhookTriggerEvents` enum. | `server-only/webhooks/*`, `types/webhook-payload.ts`, `jobs/definitions/internal/execute-webhook.handler.ts`, the webhook dialogs and settings pages, `db/schema` |
| L4 | **Fallbacks for old rows:** the `NONE` field-security normalizer in `types/document-audit-logs.ts`, the unused `Recipient.expired` column, and the "legacy unordered recipient" handling in `assign-omitted-recipient-signing-orders.ts`, `utils/recipient-groups.ts` and `utils/recipients.ts`. For the last one, first check whether any code path still writes a signing recipient with a null `signingOrder`. Fix any writer that does, make the value required for signers, then delete the fallbacks. | as listed |
| L5 | **Compatibility switches and leftovers:** `NEXT_PRIVATE_USE_LEGACY_SIGNING_SUBFILTER` (always use `ETSI.CAdES.detached`), the orphaned `@deprecated` Konva-flag comment in `constants/app.ts`, the deprecated `server-only/auth/hash.ts`, the NextAuth-era callback path, the legacy service-account and deleted-account email migrations (`migrateLegacyServiceAccount`, `LEGACY_DELETED_ACCOUNT_EMAIL`), and names kept only for compatibility (`universal/upload/server-actions.ts`). Skip anything Phase 2 already deleted. | as listed |
| L6 | **Documenso leftovers P0-0 missed:** links to `documenso.com` and `docs.documenso.com`, `support@documenso.com`, the pricing link in the self-signed email, the share page's redirect to `documenso.com`, the `@documenso.com` placeholders in invite dialogs and email previews, and seed emails. Keep the copyright and license notices (P0-0). | `git grep -n documenso.com -- ':!apps/docs'` |

These match the search but aren't compatibility code, so they stay: `pdfjs-dist/legacy/build` (pdfjs's wide-browser build), `@noble/hashes/legacy` (SHA-1 for PDF names), the CSC "legacy RSA" algorithm combinations (signing providers still use them), and the single-colon CSS pseudo-elements the branding sanitizer rejects.

**Done when:** `git grep -niE 'legacy|deprecated|backwards? compat|secondaryId|internalVersion|documenso\.com' -- ':!apps/docs'` finds only the kept items above and the copyright and license notices, the migrations are generated, and the full E2E suite passes.

### P3-T Replace tRPC with Void's built-ins (required, router by router)

Read: `guide/pages-routing/{loaders,actions-and-forms}.md`, `guide/typed-fetch.md`, `guide/server-routing.md#validation`, `guide/type-safety.md`, and spike S5's result.

Starts after P3-L. The business logic already lives in `packages/lib/server-only`; tRPC is only the transport. Each router moves in its own PR, with its area's E2E specs passing:

| tRPC today | Void |
| ---------- | ---- |
| `useQuery` for data a page shows when it loads | The page's `.server.ts` loader (`defineHandler`, `InferProps`) |
| `useMutation` behind a form or button, followed by `invalidate` | `definePageAction` with `useForm`, or `action()` for a button. Both refresh the loader data, which replaces the invalidation. |
| Calls that must not reload the page (envelope editor autosave, field and recipient edits, polling for seal status, search as you type) | `routes/api/<area>/*.ts` with `defineHandler.withValidator`, reusing the zod schemas from the `*.types.ts` files, called with typed `fetch` from `void/client`. Where the editor depends on React Query caching or optimistic updates, keep `@tanstack/react-query` around typed `fetch`; it's a client library, not a service. |
| `TRPCError` / `AppError` → tRPC error shape | `AppError` mapped to an HTTP status in one shared helper; the client's `AppError.parse` reads the response body |
| superjson dates | ISO strings over the wire; parse at the edge (`guide/type-safety.md#serialization`) |

When the last router is gone, delete `packages/trpc`, `routes/api/trpc`, `@trpc/*`, `superjson` if nothing else uses it, and the tRPC section of `AGENTS.md`. Replace that section with the Void rules: loaders for reads, page actions for form mutations, `routes/api` plus typed `fetch` for the rest.

**Done when:** `git grep -n '@trpc/'` finds nothing, and the full E2E suite passes.

Optional; each needs the owner's go-ahead and its own plan:

- Fold `packages/lib` server code into `apps/graffiti/src/server`, the way gravity keeps app code in the app. Keep `packages/ee` separate so its license file still covers exactly its code.
- Use `fate` (gravity's data client: a normalized cache and live updates) instead of P3-T's plain loaders and typed routes, if the editor turns out to need it.

---

## Phase 4: Deploy to `api.mdong.fyi` (owner-gated)

Read: `guide/deployment.md`, `guide/platform/administration/{projects,plans,email}.md`, `guide/database/postgresql.md`.

| Step | Who                          | What                                                                                                                                                                                                                                                                                                                       |
| ---- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P4-1 | Owner (platform admin)       | On `api.mdong.fyi`, enable AI, Images, Browser Run (for the OG image), Workflows capacity and Hyperdrive in the project's plan. No Sandbox is needed unless Track P fell back to one. Raise the plan's email allowance, which defaults to 200 recipients a month. Create the production Postgres and have its URL ready (D11). Have the production signing certificate (P12 and passphrase) ready. |
| P4-2 | Agent, with go-ahead per step | `void connect https://api.mdong.fyi` in `apps/graffiti` and commit `.void/project.json`. `void db set-url` (the owner pastes the URL). `void secret put` for each server key in `env.ts`, or `void secret sync` from a file the owner keeps outside the repo. The signing P12 goes in as `SIGNING_P12_BASE64`.                  |
| P4-3 | Agent, with go-ahead         | `void deploy --platform void`. It builds, provisions R2, KV and Workflows, applies migrations and goes live on the platform's default URL.                                                                                                                                                  |
| P4-4 | Agent                        | Smoke test on the deployed URL with a recipient address the platform has verified (until a sending domain exists, the shared sender reaches only verified recipients): sign up (the email arrives), create, send, sign, seal, download the signed PDF, a cron run visible in `void project logs`.                                                                                                                                    |
| P4-5 | Agent                        | Write `apps/graffiti/docs/production.md` (URLs, project id, what runs where, read-only commands; gravity's `production.md` is the model) and `docs/recovery.md` (rollback with `void project rollback`; Postgres point-in-time restore through the provider; R2 objects have no undo).                                       |
| P4-6 | Agent, with go-ahead, when the owner is ready (D11) | Sending domain: `void email domain add <domain>`, the owner adds the DNS records, then `void email domain status <domain>` until it's verified; set the project sender. Custom domain: `void domain add <domain>`. Re-run the P4-4 email steps with an unverified address. |

---

## Prisma → Drizzle cookbook

P1-0 puts these, with real table names, into `packages/db/README.md`. Imports: `db`, `Tx` from `@graffiti/db`; tables from `@graffiti/db/schema`; operators from `drizzle-orm` in Phase 1. Phase 2 codemods operator imports to `void/db`, as gravity imports them.

| Prisma                                                                        | Drizzle                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `findUnique({ where: { id } })`                                               | `db.query.envelopes.findFirst({ where: eq(envelopes.id, id) })` (returns `undefined`; normalize to `null` where callers expect it)                                                                                   |
| `findUniqueOrThrow` / `findFirstOrThrow`                                      | `findFirst` + `if (!row) { throw new AppError(AppErrorCode.NOT_FOUND) }`                                                                                                                                             |
| `include: { recipients: true, documentMeta: true }`                           | `with: { recipients: true, documentMeta: true }`                                                                                                                                                                      |
| `select: { id: true, title: true }`                                           | `columns: { id: true, title: true }`                                                                                                                                                                                  |
| Relation filter `where: { team: { members: { some: { userId } } } }`          | `where: exists(db.select().from(teamMembers).where(and(eq(teamMembers.teamId, envelopes.teamId), eq(teamMembers.userId, userId))))`, or a join. Relational queries v1 can't filter by relation.                      |
| `mode: 'insensitive'` contains                                                | `ilike(column, `%${term}%`)`                                                                                                                                                                                          |
| JSON path filter `path: ['a'], equals: x`                                     | `sql`${table.col}->>'a' = ${x}``                                                                                                                                                                                      |
| `has` / `hasSome` on arrays                                                   | `arrayContains` / `arrayOverlaps`                                                                                                                                                                                    |
| `create({ data: { …, recipients: { createMany: { data } } } })`               | `db.transaction(async (tx) => { const [row] = await tx.insert(envelopes).values(…).returning(); await tx.insert(recipients).values(data.map(…)); })`                                                                  |
| `createMany({ data })`                                                        | `db.insert(table).values(data)`                                                                                                                                                                                       |
| `update({ where, data: { count: { increment: 1 } } })`                        | `db.update(t).set({ count: sql`${t.count} + 1` }).where(…).returning()`                                                                                                                                               |
| `upsert`                                                                      | `db.insert(t).values(v).onConflictDoUpdate({ target: t.key, set: … }).returning()`                                                                                                                                    |
| `updateMany` / `deleteMany`                                                   | `db.update(t).set(…).where(…)` / `db.delete(t).where(…)`; use `.returning()` if the count is used                                                                                                                     |
| `count({ where })`                                                            | `db.$count(t, where)`                                                                                                                                                                                                 |
| `aggregate` / `groupBy`                                                       | `db.select({ k: t.k, n: count() }).from(t).where(…).groupBy(t.k)`                                                                                                                                                    |
| `orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]`, `skip`, `take`            | `.orderBy(desc(t.createdAt), desc(t.id)).offset(skip).limit(take)` (keep the id tie-breaker)                                                                                                                          |
| `$transaction(async (tx) => …)`                                               | `db.transaction(async (tx) => …)`; type helper params as `Tx`. Keep transactions short: no `fetch`, email or job triggers inside.                                                                                  |
| `$transaction([a, b])`                                                        | `db.transaction(async (tx) => { await a(tx); await b(tx); })`                                                                                                                                                         |
| `catch (e) { if (e.code === 'P2002') … }`                                     | `if (isUniqueViolation(e)) …` (`@graffiti/db/errors`)                                                                                                                                                                |
| Kysely `kyselyPrisma.$kysely.selectFrom(…)`                                   | The Drizzle query builder, or `db.execute(sql`…`)` with the same Postgres SQL                                                                                                                                        |
| `Prisma.EnvelopeGetPayload<{ include: … }>`                                   | A named type in `@graffiti/db/types` (`EnvelopeWithRecipients`), or the `Awaited<ReturnType<…>>` of the query function                                                                                              |

---

## Risks

| Risk                                                                                                     | Mitigation                                                                                                           |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| pdf-canvas doesn't match skia's output (text baseline, kerning, line wrapping, CJK fallback)                  | Track P's parity script and golden-file spec catch it on Node before skia is deleted. Unsupported canvas calls throw. If parity can't be reached, Track P's Sandbox fallback applies. |
| Worker memory (128 MB) with large PDFs or CJK fonts (a 10 MB face to parse)                                 | Load CJK faces only for CJK text, and cache parsed faces per isolate. Spikes S2 and S6 measure it. Each workflow step does one thing and returns storage keys, not bytes. Lower `DOCUMENT_SIZE_UPLOAD_LIMIT` (50 MB by default today) to what S6 shows is safe. |
| Email: 5 MiB message cap, the monthly allowance, and the shared sender reaching only verified recipients     | Download links for large PDFs. The owner raises the allowance, and registers a sending domain later (P4-6). Until then, deploys work but invites reach only verified addresses. |
| Recipient step-up auth (2FA / passkey) may not map onto Better Auth's APIs                                | P2-C step 5 decides, and the fallback reads the plugin tables directly.                                                 |
| Worker bundle size (`@libpdf/core`, Konva, react-email, pdfjs if it leaks into server code)               | Spike S9. Lazy imports. Fonts are static assets, never bundled. The P2-G lint rule keeps pdfjs client-side.             |
| 196 files of React Router behavior: search params, revalidation, scroll                                   | P2-A0 codemods once. Each page group runs its E2E specs.                                                               |
| Hyperdrive latency on chatty request paths                                                                | Batch queries with `with` / joins. Avoid N+1 in loaders. Keep Hyperdrive caching off (the platform default).         |
| Void and gravity versions drifting                                                                        | Pin to gravity's version (X2). When upgrading, search for `VOID-WORKAROUND(` and remove each tag the new version fixes. |

---

## Owner answers (2026-12-20)

| Question | Answer | Where it lands |
| -------- | ------ | -------------- |
| Licensing | Remove the EE license and its gates | D5, P0-I |
| DOCX upload | No DOCX support | D6, P0-E |
| Custom email | Drop it | D7, P0-C |
| Google Cloud HSM signing | Drop it; use `local` (P12) for now | D8, P0-E, P2-L |
| Public APIs | Not needed | D12, P0-F |
| Support emails | Not needed | D13, P0-F |
| Webhooks and external 2FA | Keep them for possible later use. `void/auth` doesn't replace external 2FA, which serves recipients without accounts. | X8, P2-F, S10 |
| tRPC | Not needed with Void; replace it after the Void port, before deploying | X3, S5, P3-T |
| Legacy compatibility (secondary IDs, V1 envelopes, v1 webhooks, old-row fallbacks) | Remove all of it in Phase 3; this is a fresh install | P3-L |
| `apps/docs` | Leave it alone | D9 |
| Names | Rename everything to graffiti, packages included | D10, X1, P0-0 |
| Postgres URL, custom domain, sending domain | Supplied later | D11, P4-1, P4-6 |

Still open: nothing blocks Phases 0–3. Phase 4 waits on the Postgres URL and the signing certificate. The sending and custom domains wait for P4-6.
