# Contributing to Graffiti

Setup is in the [README](README.md#local-development). This file covers how a change is made, checked and landed. The code style, testing and comment rules are in [`AGENTS.md`](AGENTS.md); they apply to people as much as to agents.

## Before you start

- Read [`ARCHITECTURE.md`](ARCHITECTURE.md) for the layout and [`apps/graffiti/AGENTS.md`](apps/graffiti/AGENTS.md) for the app's rules.
- Anything that touches Void (pages, routes, middleware, auth, storage, email, Workflows, crons, env, the database) starts with the matching guide in `node_modules/void/docs/`. Those docs match the installed version.
- Packages under `packages/*` never import `void/*`. If package code needs a platform feature, add a setter to the package and register the implementation in `apps/graffiti/src/server/setup.ts`.

## Making a change

1. Branch from `main`.
2. Make the change, with tests where [`AGENTS.md`](AGENTS.md#testing) asks for them: anything that parses outside input, anything persisted, security boundaries, and every bug fix.
3. Run the checks below.
4. Commit with a [Conventional Commits](https://www.conventionalcommits.org/) message: `type(scope): imperative summary`, under 72 characters, lowercase after the colon.
5. Open a pull request whose title follows the same format. Pull requests are merged with the title as the commit subject.

## Checks

| Command              | What it checks                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm run typegen`   | Generates Void's types; run it once on a fresh clone before lint and knip                |
| `pnpm run typecheck` | Types in the app (after `void prepare`) and every package                                |
| `pnpm run lint`      | Formatting and lint (`vp check`). `pnpm run lint:fix` fixes what it can                  |
| `pnpm test`          | Unit tests in every package (Vitest). `vp test run` inside one package runs only its own |
| `pnpm run knip`      | Unused files, exports and dependencies                                                   |
| `pnpm run test:e2e`  | The Playwright suite                                                                     |

CI (`.github/workflows/ci.yml`) runs all of these on every pull request, plus `vp build` for the app, and runs the E2E suite in four shards against its own Postgres.

The pre-commit hook runs `vp staged`, which runs `vp check --fix` on the files you staged (configured under `staged` in the root `vite.config.ts`). `pnpm install` installs it through `vp config`.

Skip `pnpm run build` locally unless you need it: it takes minutes and typecheck catches the same type errors.

## End-to-end tests

The specs live in `packages/testing/e2e`. Start Postgres first (`pnpm run dx:up`). Playwright resets and seeds the database with `void db seed`, then starts `vp dev` on port 3000; a server already on that port is reused as it is.

```sh
pnpm run test:e2e                                                                  # the whole suite
CI=true pnpm --filter @graffiti/testing run test:dev e2e/user/auth-flow.spec.ts  # one spec
pnpm --filter @graffiti/testing run test-ui:dev                                  # the Playwright UI
```

Set `CI=true` for command-line runs, or the browser opens on screen. `E2E_PORT` runs the server on another port.

## Database changes

1. Edit the schema in `packages/db/src/schema/*`.
2. Generate a migration: `pnpm --filter graffiti exec void db generate`. It writes to `apps/graffiti/db/migrations`.
3. Apply it locally with `pnpm run db:seed`, which resets the database, applies every migration and seeds it.

Never edit a migration that has been committed. Seed data for local work and E2E goes in `packages/db/seed` and `apps/graffiti/db/seed.ts`.

## Environment variables

Add a new key to `apps/graffiti/env.ts` with a one-line comment saying what it does. Keys without the `VITE_` prefix stay on the server; `VITE_*` keys ship to the browser. Packages read keys through `getConfig()` from `@graffiti/lib/utils/config`, never `process.env`.

## Working around Void

When Void lacks something and you work around it, tag the code with `// VOID-WORKAROUND(<slug>): <what replaces it>`, so the next Void upgrade can find and remove it.

## Deploying

Graffiti deploys with `void deploy`. Deploys, secrets (`void secret put`), databases, domains and email domains are only set up with the owner's go-ahead for that specific action.
