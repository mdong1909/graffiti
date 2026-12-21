# Graffiti

Graffiti is an open source document signing app: upload a PDF, place fields, send it to recipients, and get back a signed, sealed PDF with an audit trail. It is a fork of [Documenso](https://github.com/documenso/documenso), rebuilt as a [Void](https://void.cloud) app on Cloudflare Workers.

- [`ARCHITECTURE.md`](ARCHITECTURE.md): how the code fits together
- [`CONTRIBUTING.md`](CONTRIBUTING.md): setup, checks and how changes land
- [`apps/graffiti/SECURITY.md`](apps/graffiti/SECURITY.md): what the app protects and how
- [`AGENTS.md`](AGENTS.md): rules for coding agents (and a good summary of the code style for people)

## Tech stack

- [Void](https://void.cloud) on [Cloudflare Workers](https://developers.cloudflare.com/workers/): pages, API routes, middleware, Workflows and crons
- [PostgreSQL](https://www.postgresql.org/) through `void/db`, queried with [Drizzle](https://orm.drizzle.team/)
- [Better Auth](https://www.better-auth.com/) through `void/auth`: email and password, Google, Microsoft, OIDC, two-factor, passkeys and organisation SSO
- R2 through `void/storage`, email through `void/email`, KV through `void/kv`, Workers AI through `void/ai`, and the Cloudflare Images binding
- [React](https://react.dev/) pages rendered by `@void/react`, reading and writing data through [fate](https://fate.technology)
- [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/) and [Radix UI](https://www.radix-ui.com/)
- [React Email](https://react.email/) for email templates
- [@libpdf/core](https://www.npmjs.com/package/@libpdf/core) for PDF signing, [Konva](https://konvajs.org/) for drawing on PDFs, [pdf.js](https://mozilla.github.io/pdf.js/) for viewing them
- [Vite+](https://viteplus.dev/) (`vp`): Vite, Vitest, Oxlint, Oxfmt, the task runner and git hooks
- [Playwright](https://playwright.dev/) for end-to-end tests

## Local development

### Requirements

- Node.js 24 or later
- pnpm 12.30 or later
- Docker, for the local Postgres (or any Postgres 15 you point `DATABASE_URL` at)

### Quickstart

1. Clone the repository and install dependencies:

   ```sh
   pnpm install
   ```

2. Create `apps/graffiti/.env`. It is the only file Void reads, and it is gitignored. The minimum for local work:

   ```sh
   DATABASE_URL=postgres://documenso:password@127.0.0.1:54320/documenso
   APP_URL=http://localhost:5173
   EMAIL_FROM=graffiti+noreply@localhost.test
   ENCRYPTION_KEY=<any random string>
   ENCRYPTION_SECONDARY_KEY=<another random string>
   ```

   `apps/graffiti/env.ts` documents every key. Run `pnpm exec void env check` in `apps/graffiti` to validate the file.

3. Start Postgres and seed it:

   ```sh
   pnpm run dx
   ```

   This runs `pnpm install`, starts the `database` container from `docker/development/compose.yml` (Postgres 15 on port 54320), then resets the database, applies the migrations and seeds it with `void db seed`.

4. Start the dev server:

   ```sh
   pnpm run dev
   ```

   `pnpm run d` does steps 3 and 4 in one go.

### What runs where

- **App**: the URL `vp dev` prints, `http://localhost:5173` by default. The seed creates `admin@graffiti.test` (an admin) and `example@graffiti.test`; their test password is the default in `packages/db/seed/users.ts`.
- **Email inbox**: Void captures every email in development. The dev server prints the inbox URL (`/__void/inbox`, with an access token from `apps/graffiti/.void/dev-trigger-token`) when it starts.
- **Database**: Postgres on `127.0.0.1:54320`, user `documenso`, password `password`. `pnpm run db:studio` opens Drizzle Studio on it.

### Common commands

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `pnpm run dev`       | Start the Void dev server (`vp dev` in `apps/graffiti`)              |
| `pnpm run db:seed`   | Reset the local database, apply the migrations and seed it           |
| `pnpm run dx:down`   | Stop the local Postgres                                              |
| `pnpm run typecheck` | Type-check the app and every package                                 |
| `pnpm run lint`      | Check formatting and lint (`vp check`)                               |
| `pnpm test`          | Run the unit tests                                                   |
| `pnpm run knip`      | Find unused files, exports and dependencies                          |
| `pnpm run test:e2e`  | Run the Playwright suite against `vp dev` on port 3000               |

[`CONTRIBUTING.md`](CONTRIBUTING.md) has the rest, including schema changes and running a single E2E spec.

## Deployment

Graffiti deploys with `void deploy` to Cloudflare. It has not been deployed yet, and deploys, secrets and other cloud resources are set up only with the owner's go-ahead.

## Troubleshooting

### I'm not receiving any emails locally

Void captures every email sent through `void/email` in the local inbox instead of delivering it. Open the inbox URL the dev server prints when it starts. Mail is refused when `EMAIL_FROM` is unset, since local dev has no default sender.

### A package script can't see my environment variables

Void reads `apps/graffiti/.env` for the app. Scripts that run outside Void load it themselves, with Node's `--env-file-if-exists=../../apps/graffiti/.env` flag (as `packages/db` does) or `process.loadEnvFile` (as `apps/graffiti/db/seed.ts` and the Playwright config do).

### Lint or knip fails on a fresh clone

Run `pnpm run typegen` first. Type-aware lint and knip read the types Void generates into `apps/graffiti/.void`, which is gitignored.

## License

Graffiti is a fork of [Documenso](https://github.com/documenso/documenso), Copyright (c) Documenso, Inc. The code is licensed under the [GNU Affero General Public License v3](LICENSE), except `packages/ee`, which is under the Documenso Commercial License in [`packages/ee/LICENSE`](packages/ee/LICENSE) (its features are listed in [`packages/ee/FEATURES`](packages/ee/FEATURES)).
