# Graffiti Architecture

How the Graffiti codebase fits together, for people and agents. Commands are in [`AGENTS.md`](AGENTS.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md); the app's own rules are in [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) and its protections in [`apps/graffiti/SECURITY.md`](apps/graffiti/SECURITY.md).

## Overview

Graffiti is a document signing app: people upload PDFs, place fields, send them to recipients, and get back a signed, sealed PDF with an audit trail. It is a pnpm monorepo with one app, `apps/graffiti`, a [Void](https://void.cloud) app that runs on Cloudflare Workers.

```
Browser
   │
   ▼
Cloudflare Worker (apps/graffiti, built by Void)
   │
   ├── middleware/00…09            setup, request metadata, CSP, same-site check, current user, page guards
   │
   ├── pages/**                    server-rendered React pages; data from `*.server.ts` loaders
   ├── routes/fate.ts              fate (src/server/fate): every read and write the pages make
   ├── routes/api/sign/[token]/*   recipient signing, with the signing token as the credential
   ├── routes/api/auth/*           Better Auth through void/auth (served by Void, configured in auth.ts)
   ├── routes/api/account/*        the viewer's avatar upload and passkey step-up options
   ├── routes/api/files/*          PDFs and images from R2, checked per request
   ├── routes/api/ai/*             field and recipient detection through void/ai
   └── routes/api/csc/*            the CSC remote-signing OAuth sub-app (@graffiti/lib)
   │
   ├── workflows/run-job.ts        one Cloudflare Workflow that runs every background job
   └── crons/*.ts                  scheduled sweeps that start jobs
   │
   ▼
Postgres (void/db + Drizzle)   R2 (void/storage)   KV (void/kv)   Email (void/email)   Images binding   Workers AI (void/ai)
```

Business logic lives in `packages/*` and never imports `void/*`. The app hands each package the real implementation (database connection, storage, email sender, job runner, log sink, config) once per isolate in `apps/graffiti/src/server/setup.ts`. Packages stay plain TypeScript that unit tests run on Node.

## Monorepo layout

### Applications (`apps/`)

| Folder          | Package           | What it is                                                                               |
| --------------- | ----------------- | ---------------------------------------------------------------------------------------- |
| `apps/graffiti` | `graffiti`        | The Void app: pages, API routes, middleware, auth, workflows, crons, migrations and seed |
| `apps/docs`     | `@documenso/docs` | The documentation site (VitePress), inherited from Documenso and not yet rewritten       |

### Packages (`packages/`)

| Folder            | Package                     | What it holds                                                                                                                            |
| ----------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `lib`             | `@graffiti/lib`             | Core logic: `server-only/` (documents, envelopes, recipients, PDF sealing, webhooks, rate limits), `client-only/`, `universal/`, `jobs/` |
| `db`              | `@graffiti/db`              | Drizzle schema, relations, enums, row types, zod schemas, the Node client for tests and seeds, and the seeds                             |
| `ui`              | `@graffiti/ui`              | Shared components (gravity's Mantine theme, CSS Modules)                                                                                 |
| `email`           | `@graffiti/email`           | React Email templates and `sendMail`, which renders them and calls the injected sender                                                   |
| `signing`         | `@graffiti/signing`         | PDF signature transports: a local P12 certificate. CSC remote signing lives in `packages/lib/server-only/signing`                        |
| `pdf-canvas`      | `@graffiti/pdf-canvas`      | A canvas that Konva draws on in the Worker and that writes PDF, for field overlays, certificates and audit logs                          |
| `assets`          | `@graffiti/assets`          | Static images and fonts shared by the app and emails                                                                                     |
| `testing`         | `@graffiti/testing`         | Shared Vitest config and setup (`testConfig()`), and the Playwright E2E suite with its fixtures                                          |
| `tailwind-config` | `@graffiti/tailwind-config` | The Tailwind preset React Email inlines into email templates                                                                             |
| `tsconfig`        | `@graffiti/tsconfig`        | Shared TypeScript configs                                                                                                                |

## The app (`apps/graffiti`)

| Path                   | Role                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `void.config.ts`       | Database dialect (`pg`), typed routes, CSP (report-only), the HTML head, Worker compatibility date and flags, the Images binding     |
| `vite.config.ts`       | `voidPlugin()`, `@void/react` (React Compiler off), PostCSS, and the pdf.js character maps copied into static assets                 |
| `env.ts`               | `defineEnv`: every environment key, with one comment each. `VITE_*` keys are public                                                  |
| `auth.ts`              | `defineAuth`: Better Auth with email and password, Google, Microsoft, OIDC, two-factor, passkeys, team SSO and Turnstile             |
| `db/`                  | `schema.ts` re-exports `@graffiti/db/schema/app`; `migrations/` is generated by `void db generate`; `seed.ts` runs the package seeds |
| `middleware/`          | Global middleware, run in filename order                                                                                             |
| `pages/`               | File-based pages grouped as `(authenticated)`, `(unauthenticated)`, `(recipient)`, `(share)` and `(profile)`                         |
| `routes/`              | API handlers (`routes/api/**`) and the share page's Open Graph image (`routes/share/[slug]/opengraph.ts`)                            |
| `workflows/run-job.ts` | The Workflow that runs background jobs                                                                                               |
| `crons/`               | One file per schedule                                                                                                                |
| `src/server/`          | Server-only app code: `setup.ts`, auth hooks and policy, file handlers, rate-limit middleware, request state, R2 and KV adapters     |
| `src/client/`          | Browser-only app code: the auth client, session loading, URL helpers                                                                 |
| `src/components/`      | App components (dialogs, forms, tables)                                                                                              |
| `public/`              | Static assets, including the fonts the PDF renderer fetches                                                                          |
| `docs/decisions.md`    | The log of migration decisions and their reasons                                                                                     |

### Request flow

Void runs `middleware/` in filename order on every request:

1. `00.setup.ts` imports `src/server/setup.ts`, which registers the package implementations once per isolate.
2. `02.request-metadata.ts` records the client IP (from `cf-connecting-ip` only) and user agent for audit logs and rate limits.
3. `03.content-policy.ts` adds `worker-src 'self' blob:` to Void's CSP so the PDF viewer can start its worker.
4. `04.same-site.ts` refuses a cross-origin `POST` to `/fate` and the cookie-authenticated `/api` prefixes in `GUARDED_PREFIXES` (`src/server/same-site.ts`).
5. `05.images-and-fonts.ts` hands packages the Images binding and the static-asset font loader.
6. `06.current-user.ts` stores the signed-in user and the preferred team cookie.
7. `07.sections.ts` redirects signed-out visitors away from `/settings` and `/t/*`, and non-admins away from `/admin`.
8. `08.shared.ts` loads what every page needs (session with the user's teams and their roles, theme, site banner, public config).
9. `09.password-change-two-factor.ts` requires a current 2FA code before Better Auth changes a password.

Then the page or route runs. A page's `.server.ts` loader returns its props; reads after navigation and every write go through `/fate`.

### Document signing flow

```
1. Upload       PDF ──▶ /api/files upload route ──▶ R2 (key stored on DocumentData)
2. Prepare      recipients and fields ──▶ Postgres
3. Send         fate mutation ──▶ jobs.triggerJob('send.signing.requested.email') ──▶ run-job Workflow ──▶ void/email
4. Sign         recipient opens /sign/[token] ──▶ fields saved through /api/sign/[token]/*
5. Seal         last signature ──▶ 'internal.seal-document' job:
                  pdf-canvas burns in fields, certificate and audit log ──▶ @graffiti/signing signs ──▶ R2
6. Notify       completion emails and webhooks (more jobs)
```

## Platform services

| Concern     | How                                                                                                                                                                                                                                                                                                            | Code                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Database    | Postgres through `void/db` (Hyperdrive when deployed). Packages query with Drizzle through `@graffiti/db`, whose client wraps `void/db`'s connection. Migrations are generated by `void db generate`                                                                                                           | `packages/db`, `apps/graffiti/db/`                                                     |
| Auth        | `void/auth` (Better Auth). Users have integer ids. Sign-up and sign-in switches come from env (`src/server/auth/policy.ts`); signup checks and security-event logging run in hooks                                                                                                                             | `apps/graffiti/auth.ts`, `apps/graffiti/src/server/auth/`                              |
| Teams       | Every document, template, setting, plan claim and monthly usage count belongs to a team. Members join directly (`TeamMember`, role `ADMIN`, `MANAGER` or `MEMBER`) by invite or SSO; sign-up creates a personal team owned by the user                                                                         | `packages/db/src/schema/teams.ts`, `packages/lib/server-only/team/`                    |
| Team SSO    | A team on a claim with the authentication portal flag can configure an OIDC provider (`TeamAuthenticationPortal`). Users sign in at `/t/[teamUrl]/signin`; the first sign-in creates or links the account and adds it to the team with the portal's default role, plus a personal team if the portal allows it | `packages/lib/server-only/team/team-sso-provider.ts`, `apps/graffiti/src/server/auth/` |
| Storage     | R2 through `void/storage`. Packages call the `StorageProvider` the app registers; keys are chosen by the server. Files are streamed through app routes, never presigned                                                                                                                                        | `packages/lib/universal/upload/`, `apps/graffiti/src/server/r2-storage-provider.ts`    |
| Email       | `void/email` `sendEmail`, registered with `setEmailSender`. In `vp dev`, mail goes to the local inbox at `/__void/inbox`                                                                                                                                                                                       | `packages/email/mailer.ts`                                                             |
| Jobs        | `jobs.triggerJob()` starts an instance of the `run-job` Workflow with an idempotent id. Each job's steps run as Workflow steps, so a failed step retries on its own                                                                                                                                            | `packages/lib/jobs/`, `apps/graffiti/workflows/run-job.ts`, `src/server/jobs/`         |
| Crons       | Each `crons/*.ts` exports its schedule and starts one job, with an instance id derived from the scheduled time so a repeated run is a no-op                                                                                                                                                                    | `apps/graffiti/crons/`                                                                 |
| Cache       | KV holds the site settings (the banner) for 60 seconds; an admin write deletes the key                                                                                                                                                                                                                         | `apps/graffiti/src/server/site-settings-cache.ts`                                      |
| Rate limits | Better Auth's own limits on `/api/auth/*`; a Postgres-backed limiter for `/fate`, AI and other routes                                                                                                                                                                                                          | `packages/lib/server-only/rate-limit/`, `apps/graffiti/src/server/rate-limit.ts`       |
| Images      | The Cloudflare Images binding (`IMAGES`) resizes and re-encodes avatars, logos and content images                                                                                                                                                                                                              | `packages/lib/utils/images/`                                                           |
| PDF         | `@libpdf/core` for parsing, editing and signing; Konva on `@graffiti/pdf-canvas` for drawing; pdf.js in the browser for viewing                                                                                                                                                                                | `packages/lib/server-only/pdf/`, `packages/pdf-canvas`                                 |
| AI          | `void/ai` runs a Gemini model for field and recipient detection on page images the browser renders                                                                                                                                                                                                             | `apps/graffiti/src/server/ai/`, `packages/lib/server-only/ai/`                         |
| Logging     | `void/log`, behind `@graffiti/lib/utils/logger` for packages                                                                                                                                                                                                                                                   | `packages/lib/utils/logger.ts`                                                         |
| OG images   | `void/image` `renderOgImage` for share links                                                                                                                                                                                                                                                                   | `apps/graffiti/routes/share/[slug]/opengraph.ts`                                       |

### Crons

| File                              | Schedule     | Job                                            |
| --------------------------------- | ------------ | ---------------------------------------------- |
| `seal-document-sweep.ts`          | every 15 min | Seals finished documents the seal job missed   |
| `expire-recipients-sweep.ts`      | every 15 min | Expires recipients past their signing deadline |
| `send-signing-reminders-sweep.ts` | every 15 min | Sends due signing reminders                    |
| `cleanup-rate-limits.ts`          | every 15 min | Deletes expired rate-limit entries             |

## Configuration

Every key is declared in `apps/graffiti/env.ts`. Void reads `apps/graffiti/.env` in development (gitignored); deployed values are Void secrets. Packages read settings through `getConfig()` (`packages/lib/utils/config.ts`), which `setup.ts` points at `void/env`. `pickPublicConfig` chooses the few values the browser gets.

## Development

```bash
pnpm run dx          # install, start Postgres (Docker, port 54320), reset and seed it
pnpm run dev         # vp dev in apps/graffiti
pnpm run db:seed     # reset, migrate and seed the local database again
pnpm run db:studio   # Drizzle Studio on the local database
pnpm run typecheck
pnpm run lint
pnpm test            # unit tests
pnpm run test:e2e    # Playwright against vp dev on port 3000
```

`docker/development/compose.yml` runs one Postgres 15 container named `database` on port 54320 (user `documenso`, password `password`). Nothing else runs in Docker.
