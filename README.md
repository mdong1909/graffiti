# Graffiti

Graffiti is a MCST management app. Built using [Void](https://void.cloud) app on Cloudflare Workers.

- [`ARCHITECTURE.md`](ARCHITECTURE.md): how the code fits together
- [`apps/graffiti/SECURITY.md`](apps/graffiti/SECURITY.md): what the app protects and how
- [`AGENTS.md`](AGENTS.md): rules for coding agents (and a good summary of the code style for people)

## How the tools connect

Every contract out for signing and every tender is followed as an issue. What happens is posted on home, and the bell tells the people it involves.

```mermaid
flowchart TD
  vendors[Vendors]
  tenders[Tenders]
  files[Files]
  signing[Signing]
  equipment[Equipment]
  map[Map]
  projects[Projects]
  issues[Issues]
  home[Home]
  bell[Bell]

  vendors -->|are invited to bid| tenders
  vendors -->|are named on| files
  vendors -->|look after| equipment
  vendors -->|are added to| projects
  vendors -->|open, update and are added to| issues

  tenders -->|keep their bids in| files
  files -->|are sent for| signing
  signing -->|adds the signed PDF to| files
  files -->|are linked to| equipment
  equipment -->|is pinned on| map

  tenders ==>|are followed as| issues
  signing ==>|is followed as| issues
  files -->|are added to| issues
  projects -->|group| issues

  issues -->|updates| home
  files -->|uploads| home
  equipment -->|changes| home
  vendors -->|changes| home
  issues -->|updates| bell
  home -->|comments and reactions| bell
```

A comment on an issue's post on home is a comment on the issue. Signing and tenders also ring the bell themselves, such as when it's someone's turn to sign or a bid comes in.

A vendor's people sign in too. In issues, files and on home, they see only what is their company's, shared with it, or in a project it was added to.

## Tech stack

- [Void](https://void.cloud) on [Cloudflare Workers](https://developers.cloudflare.com/workers/): pages, API routes, middleware, Workflows and crons
- [PostgreSQL](https://www.postgresql.org/) through `void/db`, queried with [Drizzle](https://orm.drizzle.team/)
- [Better Auth](https://www.better-auth.com/) through `void/auth`: email and password, Google, Microsoft, OIDC, two-factor and passkeys
- R2 through `void/storage`, email through `void/email`, KV through `void/kv`, and the Cloudflare Images binding
- [React](https://react.dev/) pages rendered by `@void/react`, reading and writing data through [fate](https://fate.technology)
- [Mantine](https://mantine.dev/) with Graffiti's own theme, styled with CSS Modules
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
   DATABASE_URL=postgres://graffiti:password@127.0.0.1:54320/graffiti
   APP_URL=http://localhost:5173
   EMAIL_FROM=graffiti+noreply@localhost.test
   ENCRYPTION_KEY=<any random string>
   ENCRYPTION_SECONDARY_KEY=<another random string>
   AUTH_TRUSTED_KEY=<another random string>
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

- **App**: the URL `vp dev` prints, `http://localhost:5173` by default. The seed creates one estate with `admin@graffiti.test` (its owner and an admin), `example@graffiti.test` and `medium-account@graffiti.test` (agents) and `council@graffiti.test` (a council member); their test password is the default in `apps/graffiti/db/seed/users.ts`.
- **Demo data**: the seed also plays out two months in the estate (`apps/graffiti/db/seed/demo/story.ts`), so every tool has something in each state it can be in: contracts, tenders with bids, issues, tags, vendors, equipment, map pins, the feed and notifications. It adds `priya@graffiti.test` (a council member and an admin), `marcus@graffiti.test` (an agent), `daniel@graffiti.test`, who has left, and `casey@graffiti.test` and `robin@graffiti.test`, who work for a consultant and see only the issues shared with it. `SKIP_DEMO_SEED=true` leaves it out, and `SKIP_MEDIUM_ACCOUNT_SEED=true` the account with 1,000 documents.
- **Seeded files**: the dev server puts the seeded files in its local storage when it starts, which needs `AUTH_TRUSTED_KEY` in `apps/graffiti/.env`. Restart it after seeding.
- **Email inbox**: Void captures every email in development. The dev server prints the inbox URL (`/__void/inbox`, with an access token from `apps/graffiti/.void/dev-trigger-token`) when it starts.
- **Database**: Postgres on `127.0.0.1:54320`, user `graffiti`, password `password`. `pnpm run db:studio` opens Drizzle Studio on it.

### Common commands

| Command                   | What it does                                               |
| ------------------------- | ---------------------------------------------------------- |
| `pnpm run dev`            | Start the Void dev server (`vp dev` in `apps/graffiti`)    |
| `pnpm run dev:design`     | Start the design app on port 3001, with no database        |
| `pnpm run db:seed`        | Reset the local database, apply the migrations and seed it |
| `pnpm run setup:worktree` | Give a git worktree its own database, port and `.env`      |
| `pnpm run dx:down`        | Stop the local Postgres                                    |
| `pnpm run check`          | Check formatting, lint and types                           |
| `pnpm run check:fix`      | The same, fixing what it can                               |
| `pnpm test`               | Run the unit tests                                         |
| `pnpm run clean`          | Delete dependencies, build output and generated files      |
| `pnpm run knip`           | Find unused files, exports and dependencies                |
| `pnpm run test:browser`   | Run the component tests that need a browser, in Chromium   |
| `pnpm run test:e2e`       | Run the Playwright suite against `vp dev` on port 3000     |

[`AGENTS.md`](AGENTS.md) has the rest, including running a single E2E spec.

## Setting up an estate

An installation serves one estate, and people join it by invitation only. Until there is one, `/signin` leads to `/setup`, which creates the estate and its first admin and signs them in. A database made by `pnpm run db:seed` already has both.

1. Make a setup key with `openssl rand -hex 32`. It keeps a stranger from claiming a new installation first.
2. Set it as `SETUP_KEY`: in `apps/graffiti/.env` locally, or with `void secret put SETUP_KEY` in `apps/graffiti` for the deployed app.
3. Open `/setup`, enter the key and fill in the form.
4. Delete the key (`void secret delete SETUP_KEY`). It does nothing once there is an estate.

To do it from a terminal instead, run this after the migrations, against the database `DATABASE_URL` names (from the shell, or else `apps/graffiti/.env`):

```sh
pnpm run setup:estate --name "Harbour View" --admin-name "Ada Tan" --admin-email ada@example.com
```

That admin has no password yet and asks for a link at `/forgot-password` to choose one. Running the command again changes nothing. It fails if the estate that exists has another name or owner.

## Deployment

Every merge to `main` deploys to https://graffiti.mdong.fyi straight away, applying pending database migrations; the checks run only on pull requests (the `deploy` job in `.github/workflows/ci.yml`). Any other deploy, secrets and other cloud resources need the owner's go-ahead.

The job uses a deploy token that works for this project only, kept as `VOID_TOKEN` in GitHub's `production` environment. It lasts at most 90 days. To replace it, run these in `apps/graffiti`:

1. `pnpm exec void project token list` shows its id.
2. `pnpm exec void project token renew <id> --expires-in 90` prints a new one and stops the old one.
3. `gh secret set VOID_TOKEN --env production` saves it.

[`production.md`](apps/graffiti/docs/production.md) says what runs where and what isn't set up yet, and [`recovery.md`](apps/graffiti/docs/recovery.md) says how to roll back or restore.

## Troubleshooting

### I'm not receiving any emails locally

Void captures every email sent through `void/email` in the local inbox instead of delivering it. Open the inbox URL the dev server prints when it starts. Mail is refused when `EMAIL_FROM` is unset, since local dev has no default sender.

### A package script can't see my environment variables

Void reads `apps/graffiti/.env` for the app. Scripts that run outside Void load it themselves, with Node's `--env-file-if-exists=.env` flag (as the app's `db:seed` script does) or `process.loadEnvFile` (as `apps/graffiti/db/seed.ts` and the Playwright config do).

### Lint or knip fails on a fresh clone

Run `pnpm run typegen` first. Type-aware lint and knip read the types Void generates into `apps/graffiti/.void`, which is gitignored.
