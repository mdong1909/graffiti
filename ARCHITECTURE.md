# Graffiti Architecture

How the Graffiti codebase fits together, for people and agents. Commands are in [`AGENTS.md`](AGENTS.md); the app's own rules are in [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) and its protections in [`apps/graffiti/SECURITY.md`](apps/graffiti/SECURITY.md).

## Overview

Graffiti is a document signing app: people upload PDFs, place fields, send them to recipients, and get back a signed, sealed PDF with an audit trail. It is a pnpm monorepo. The product is `apps/graffiti`, a [Void](https://void.cloud) app that runs on Cloudflare Workers; `apps/design`, beside it, is where new screens are tried.

```
Browser
   │
   ▼
Cloudflare Worker (apps/graffiti, built by Void)
   │
   ├── middleware/00…05            request setup and CSP, same-site check, page guards, shared page data
   │
   ├── pages/**                    server-rendered React pages; data from `*.server.ts` loaders
   ├── routes/fate.ts              fate (src/server/fate and each tool): every read and write the pages make
   ├── routes/api/sign/[token]/*   recipient signing: the token, and the session of a signer with an account
   ├── routes/api/auth/*           Better Auth through void/auth (served by Void, configured in auth.ts)
   ├── routes/api/account/*        the viewer's avatar upload
   ├── routes/api/files/*          PDFs and images from R2, checked per request
   └── routes/api/csc/*            the CSC remote-signing OAuth sub-app (src/tools/esignature/signing/csc)
   │
   ├── workflows/run-job.ts        one Cloudflare Workflow that runs every background job
   └── crons/*.ts                  scheduled sweeps that start jobs
   │
   ▼
Postgres (void/db + Drizzle)   R2 (void/storage)   KV (void/kv)   Email (void/email)   Images binding   Browser Run
```

The tables and the code that queries them live in the app: `apps/graffiti/db`, `apps/graffiti/src/tools/<tool>` for what one tool needs, and `apps/graffiti/src/server/<area>` for what the app or several tools need. Packages hold what knows nothing of the tables, and never import the app.

Neither the packages nor that server code imports `void/*`, apart from the few adapters listed in `VOID_ADAPTERS` in `vite.config.ts`. `apps/graffiti/src/server/setup.ts` hands them the real implementations (database connection, storage, email sender, job runner, log sink, config) once per isolate, so all of it stays plain TypeScript that unit tests run on Node.

## Monorepo layout

### Applications (`apps/`)

| Folder          | Package    | What it is                                                                                                                                                                            |
| --------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/graffiti` | `graffiti` | The Void app: pages, API routes, middleware, auth, workflows, crons, migrations and seed                                                                                              |
| `apps/design`   | `design`   | Where screens are tried before they're built, with the shared shell and components and made-up data. Its `/ui` page shows the design system. No database or sign-in, and not deployed |

### Packages (`packages/`)

| Folder       | Package                | What it holds                                                                                                                                                                                                                                     |
| ------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared`     | `@graffiti/shared`     | Code that runs everywhere: types, zod schemas, constants, pure functions, the field and content renderers, and `records/` (enums and the rows packages and browser code read)                                                                     |
| `server`     | `@graffiti/server`     | Worker-only code that knows nothing of the tables: crypto, PDF helpers, the CSC signing client, the storage provider, image handling and the job runner                                                                                           |
| `client`     | `@graffiti/client`     | Browser code that renders nothing: hooks and helpers                                                                                                                                                                                              |
| `ui`         | `@graffiti/ui`         | Components, one export for each file in `src`, shown at `/ui` in `apps/design`                                                                                                                                                                    |
| `charts`     | `@graffiti/charts`     | Charts, drawn from the same theme                                                                                                                                                                                                                 |
| `shell`      | `@graffiti/shell`      | The frame around every page: header, sidebar, phone tab bar, page layouts, error pages. `apps/graffiti` puts it around every signed-in page in `src/client/layouts/app-frame.tsx`, except the document editor. It imports `@void/react` for links |
| `email`      | `@graffiti/email`      | React Email templates and `sendMail`, which renders them and calls the injected sender                                                                                                                                                            |
| `signing`    | `@graffiti/signing`    | PDF signature transports: a local P12 certificate. CSC remote signing lives in `apps/graffiti/src/tools/esignature/signing/csc` and its database-free half in `packages/server/src/signing`                                                       |
| `pdf-canvas` | `@graffiti/pdf-canvas` | A canvas that Konva draws on in the Worker and that writes PDF, for field overlays, certificates and audit logs                                                                                                                                   |
| `assets`     | `@graffiti/assets`     | Static images and fonts shared by the app and emails                                                                                                                                                                                              |
| `testing`    | `@graffiti/testing`    | Shared Vitest config and setup (`testConfig()`), and the Playwright E2E suite with its fixtures                                                                                                                                                   |

Each package may import only the ones below it, as in gravity. `PACKAGE_IMPORTS` in `vite.config.ts` is that list as data, and lint fails an import outside it:

| Package                      | May import                                 |
| ---------------------------- | ------------------------------------------ |
| `shared`                     | `pdf-canvas`                               |
| `client`, `email`, `signing` | `shared`                                   |
| `server`                     | `shared`, `email`, `signing`, `pdf-canvas` |
| `ui`                         | `client`, `shared`, `assets`               |
| `charts`                     | `ui`, `shared`                             |
| `shell`                      | `charts`, `ui`, `client`, `shared`         |

`shared`, `server` and `client` have no build: import a file by its path in `src`, extension and all (`@graffiti/shared/utils/teams.ts`).

Tables are defined once, in `apps/graffiti/db/schema`. The rows packages need are written out in `packages/shared/src/records/rows.ts`, and `apps/graffiti/db/rows.check.ts` fails the typecheck when one stops matching its table.

## The app (`apps/graffiti`)

| Path                   | Role                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `void.config.ts`       | Database dialect (`pg`), typed routes, CSP (report-only), the HTML head, Worker compatibility date and flags, the Images binding and Browser Run                                                                                                                                                                            |
| `vite.config.ts`       | `voidPlugin()`, `@void/react` (React Compiler off), PostCSS, and the pdf.js character maps copied into static assets                                                                                                                                                                                                        |
| `env.ts`               | `defineEnv`: every environment key, with one comment each. `VITE_*` keys are public                                                                                                                                                                                                                                         |
| `auth.ts`              | `defineAuth`: Better Auth with email and password, Google, Microsoft, OIDC, two-factor, passkeys and Turnstile                                                                                                                                                                                                              |
| `db/`                  | `schema/` holds the tables, which `schema.ts` exports to Void; `client.ts` is the database client; `migrations/` is generated by `void db generate`; `seed.ts` runs the seeds in `seed/`                                                                                                                                    |
| `middleware/`          | Global middleware, run in filename order                                                                                                                                                                                                                                                                                    |
| `pages/`               | File-based pages grouped as `(authenticated)`, `(tools)`, `(unauthenticated)`, `(recipient)` and `(share)`                                                                                                                                                                                                                  |
| `routes/`              | API handlers (`routes/api/**`) and the share page's Open Graph image (`routes/share/[slug]/opengraph.ts`)                                                                                                                                                                                                                   |
| `workflows/run-job.ts` | The Workflow that runs background jobs                                                                                                                                                                                                                                                                                      |
| `crons/`               | One file per schedule                                                                                                                                                                                                                                                                                                       |
| `email/`               | What happens to email sent to the app. `_default.ts` adds attachments to the estate's files, from any of its members                                                                                                                                                                                                        |
| `src/tools/`           | A folder per feature, browser and Worker code together; Worker-only files end in `.server.ts`. A folder's `tool.ts` says how the tool is shown, and `registry.ts` collects them for the navigation and the search. `esignature/` is signing: `documents/`, `editor/`, `signing/`, `viewer/`, `pdf/`, `emails/` and `files/` |
| `src/server/`          | Server-only code the app or several tools need: an area per folder (`team/`, `user/`, `jobs/`, ...) with its queries, plus `setup.ts`, auth hooks and policy, rate-limit middleware, request state, R2 and KV adapters                                                                                                      |
| `src/client/`          | Browser-only code the app or several tools need, a folder per area: `layouts/`, `navigation/`, `settings/`, `account/`, `team/`, `auth/`, `fate/`, `url/`, `ui/`                                                                                                                                                            |
| `public/`              | Static assets, including the fonts the PDF renderer fetches                                                                                                                                                                                                                                                                 |
| `docs/decisions.md`    | The log of migration decisions and their reasons                                                                                                                                                                                                                                                                            |

### Request flow

Void runs `middleware/` in filename order on every request:

1. `00.request.ts` prepares the request: it imports `src/server/setup.ts` (which registers the package implementations once per isolate), hands packages the Images binding and the static-asset font loader, records the client IP (from `cf-connecting-ip` only) and user agent for audit logs and rate limits, and adds `worker-src 'self' blob:` to Void's CSP so the PDF viewer can start its worker.
2. `01.same-site.ts` refuses a cross-origin `POST` to `/fate` and the cookie-authenticated `/api` prefixes in `GUARDED_PREFIXES` (`src/server/same-site.ts`).
3. `02.sections.ts` sends signed-out visitors to `/settings` or a tool's pages to sign in, with the page they asked for in `returnTo`, and a page's old address to where it is now. Someone who joined through a provider goes to `/welcome` first, until they have given a WhatsApp number.
4. `03.shared.ts` loads what every page needs (session with the user's team and their role in it, theme, site banner, public config).
5. `04.password-change-two-factor.ts` requires a current 2FA code before Better Auth changes a password.

Then the page or route runs. A page's `.server.ts` loader returns its props; reads after navigation and every write go through `/fate`.

### Document signing flow

```
1. Upload       PDF ──▶ /api/files upload route ──▶ R2 (key stored on DocumentData)
2. Prepare      recipients and fields ──▶ Postgres
3. Send         fate mutation ──▶ jobs.triggerJob('send.signing.requested.email') ──▶ run-job Workflow ──▶ void/email
4. Sign         recipient opens /sign/[token] ──▶ fields saved through /api/sign/[token]/*
                  a signer with an account is signed in and confirms with a password or passkey (`/confirm`)
5. Seal         last signature ──▶ 'internal.seal-document' job:
                  pdf-canvas burns in fields, certificate and audit log ──▶ @graffiti/signing signs ──▶ R2
6. Notify       completion emails (more jobs)
```

## Platform services

| Concern     | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Code                                                                                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database    | Postgres through `void/db` (Hyperdrive when deployed). Server code queries with Drizzle through `db/client.ts`, which wraps `void/db`'s connection. Migrations are generated by `void db generate`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `apps/graffiti/db`, `apps/graffiti/db/`                                                                                                                                             |
| Auth        | `void/auth` (Better Auth). Users have integer ids. The sign-in providers come from env (`src/server/auth/policy.ts`). Nobody can sign up: hooks refuse a new account without a pending invite for its verified email, and log security events                                                                                                                                                                                                                                                                                                                                                                                                                                      | `apps/graffiti/auth.ts`, `apps/graffiti/src/server/auth/`                                                                                                                           |
| Teams       | An installation has one team, the estate, made at `/setup` or by `pnpm run setup:estate`. Every document, template, setting and monthly usage count belongs to it. People join by invite (`EstateMember`, role `AGENT`, `COUNCIL` or, for someone who works for a vendor, `CONTRACTOR` with a `vendorId`; and `isAdmin` for those who may do everything; what each role may do is in `packages/shared/src/constants/permissions.ts`). No address names the team: `src/server/team/get-active-team.ts` finds the signed-in person's, and gives nothing to someone without an active membership; ending a membership sets `endedAt` and switches the account off, and keeps the rows | `apps/graffiti/db/schema/estates.ts`, `apps/graffiti/src/server/team/`                                                                                                              |
| Storage     | R2 through `void/storage`. Packages call the `StorageProvider` the app registers; keys are chosen by the server. Files are streamed through app routes, never presigned                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `packages/server/src/upload/`, `apps/graffiti/src/server/r2-storage-provider.ts`                                                                                                    |
| Email       | `void/email` `sendEmail`, registered with `setEmailSender`. In `vp dev`, mail goes to the local inbox at `/__void/inbox`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `packages/email/mailer.ts`                                                                                                                                                          |
| Jobs        | `jobs.triggerJob()` starts an instance of the `run-job` Workflow with an idempotent id. Each job's steps run as Workflow steps, so a failed step retries on its own                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `packages/server/src/jobs/`, `apps/graffiti/src/server/jobs/`, `apps/graffiti/src/tools/esignature/{emails,signing,pdf}/`, `apps/graffiti/workflows/run-job.ts`, `src/server/jobs/` |
| Crons       | Each `crons/*.ts` exports its schedule and starts one job, with an instance id derived from the scheduled time so a repeated run is a no-op                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `apps/graffiti/crons/`                                                                                                                                                              |
| Cache       | KV holds the site settings (the banner) for 60 seconds. Nothing in the app changes them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `apps/graffiti/src/server/site-settings-cache.ts`                                                                                                                                   |
| Signers     | `Recipient.userId` is the signer's account. `findSigner` decides on each request whether a recipient has an account, is invited or is a vendor who signs by link. Someone with an account confirms once per document: a row in `IdentityConfirmation` for that person, session and recipient, used up in the transaction that signs                                                                                                                                                                                                                                                                                                                                                | `apps/graffiti/src/tools/esignature/signing/signer-account.server.ts`, `apps/graffiti/src/server/auth/identity-confirmation.ts`                                                     |
| Rate limits | Better Auth's own limits on `/api/auth/*`; a Postgres-backed limiter for `/fate` and other routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `apps/graffiti/src/server/rate-limit/`, `apps/graffiti/src/server/rate-limit.ts`                                                                                                    |
| Images      | The Cloudflare Images binding (`IMAGES`) resizes and re-encodes avatars                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `packages/server/src/images/`                                                                                                                                                       |
| PDF         | `@libpdf/core` for parsing, editing and signing; Konva on `@graffiti/pdf-canvas` for drawing; pdf.js in the browser for viewing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `packages/server/src/pdf/`, `apps/graffiti/src/tools/esignature/pdf/`, `packages/pdf-canvas`                                                                                        |
| Logging     | `void/log`, behind `@graffiti/shared/utils/logger.ts` for packages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `packages/shared/src/utils/logger.ts`                                                                                                                                               |

### AI apps

People's own AI apps read Graffiti over MCP at `/api/mcp` (`apps/graffiti/src/server/mcp`), as the person who connected them and changing nothing. Better Auth's OAuth provider signs them in, once an admin has turned AI access on. The reasons are in [`.agents/plans/0039_connect-any-ai.md`](.agents/plans/0039_connect-any-ai.md).

### Crons

| File                              | Schedule     | Job                                                            |
| --------------------------------- | ------------ | -------------------------------------------------------------- |
| `seal-document-sweep.ts`          | every 15 min | Seals finished documents the seal job missed                   |
| `expire-recipients-sweep.ts`      | every 15 min | Expires recipients past their signing deadline                 |
| `send-signing-reminders-sweep.ts` | every 15 min | Sends due signing reminders                                    |
| `cleanup-rate-limits.ts`          | every 15 min | Deletes expired rate-limit entries                             |
| `read-file-texts.ts`              | every 15 min | Reads the words of uploads for search                          |
| `clean-up-ai-access.ts`           | daily        | Ends AI apps' lapsed connections and deletes their old records |

## Configuration

Every key is declared in `apps/graffiti/env.ts`. Void reads `apps/graffiti/.env` in development (gitignored); deployed values are Void secrets. Packages read settings through `getConfig()` (`packages/shared/src/utils/config.ts`), which `setup.ts` points at `void/env`. `pickPublicConfig` chooses the few values the browser gets.

## Development

```bash
pnpm run dx          # install, start Postgres (Docker, port 54320), reset and seed it
pnpm run dev         # vp dev in apps/graffiti
pnpm run db:seed     # reset, migrate and seed the local database again
pnpm run db:studio   # Drizzle Studio on the local database
pnpm run check:fix   # format, lint and type-check, fixing what it can
pnpm test            # unit tests
pnpm run test:browser # component tests in Chromium
pnpm run test:e2e    # Playwright against vp dev on port 3000
```

`docker/development/compose.yml` runs one Postgres 15 container named `database` on port 54320 (user `graffiti`, password `password`). Nothing else runs in Docker.
