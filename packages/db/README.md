# @graffiti/db

Drizzle schema, relations, client, enums, types and seeds. Phase 1 of the Void migration replaces Prisma with this package one area at a time. Prisma still owns migrations until P1-9.

## Layout

- `src/schema/*.ts`: one file per domain, plus `enums.ts` (pgEnums built from `src/enums.ts`) and `custom-types.ts` (`bytea`).
- `src/relations.ts`: a `relations()` call per model, using Prisma's relation field names so `with: { recipients: true }` reads like `include`.
- `src/enums.ts`: client-safe const objects with the Prisma enum names and values. It imports no drizzle, so browser bundles can use it.
- `src/types.ts`: row types named like the Prisma models (`Envelope`, `Recipient`, ...) and a few composed helpers.
- `src/zod.ts`: `{Model}Schema` and `{Enum}Schema` under the names the generated Prisma zod used.
- `src/errors.ts`: `isUniqueViolation`, `isForeignKeyViolation` (replace `P2002` checks).
- `src/client.ts`: `db`, `Db`, `Tx`. `@graffiti/db/node` is the same client for tests and scripts.
- `seed/*`: ports of the Prisma seeds, imported as `@graffiti/db/seed/<name>`. `seed/reference-data.ts` holds the rows Prisma migrations used to insert (internal subscription claims, id counters, the site banner).

## Differences from the plan

- Column names stay camelCase (no `casing: 'snake_case'`). Prisma and Drizzle must read the same database while call sites move over one area at a time, and Prisma's columns are camelCase. Phase 2 can pick a casing when it generates the baseline migration.
- Builders import from `drizzle-orm/pg-core` and zod schemas from `drizzle-zod` 0.7.1 (zod 3). `void` 1.18.0 is younger than the repo's seven-day `minimumReleaseAge` (`void`, `@void/*` and `@voidzero-dev/*` are now excluded, but its `@cloudflare/*`, `miniflare`, `mysql2`, `ignore` and `@napi-rs/keyring` dependencies are not), and `void/drizzle-zod` produces zod 4 schemas, which don't mix with this repo's zod 3 schemas. P2-0 swaps both when the repo moves to zod 4.
- `packages/prisma` stays in place until P1-9 instead of being `git mv`'d.
- `numeric` columns (`Field.positionX`, `width`, ...) come back as strings, not `Decimal`. Wrap with `Number()` at the call site.
- Scalar list columns (`roles`, `events`, ...) are `NOT NULL`; Prisma's are nullable in the database but never null in practice.

## Local setup

```bash
pnpm --filter @graffiti/db run db:push   # empty database only; needs pg_trgm
pnpm --filter @graffiti/db run db:seed
```

`db:push` creates the schema on an empty database. An existing Prisma-migrated database already matches it. Run `CREATE EXTENSION IF NOT EXISTS pg_trgm` first; two Recipient indexes use `gin_trgm_ops`.

## Prisma to Drizzle cookbook

Imports: `db`, `Tx` from `@graffiti/db`; tables from `@graffiti/db/schema`; operators from `drizzle-orm`. Table variables are the plural camelCase of the model (`envelopes`, `recipients`, `teamEmails`, `adminRuleMatches`).

| Prisma                                                                        | Drizzle                                                                                                                                                                                                              |
|
