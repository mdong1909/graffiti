# @graffiti/db

Drizzle schema, relations, client, enums, types and seeds. Prisma was removed in Phase 1 of the Void migration. There are no committed migrations yet; Phase 2 generates the baseline.

## Layout

- `src/schema/*.ts`: one file per domain, plus `enums.ts` (pgEnums built from `src/enums.ts`) and `custom-types.ts` (`bytea`).
- `src/relations.ts`: a `relations()` call per model, named like the old Prisma relations so `with: { recipients: true }` reads like `include`.
- `src/enums.ts`: client-safe const objects with the original enum names and values. It imports no drizzle, so browser bundles can use it.
- `src/types.ts`: row types named like the original models (`Envelope`, `Recipient`, ...) and a few composed helpers.
- `src/zod.ts`: `{Model}Schema` and `{Enum}Schema` under the names the generated zod used.
- `src/errors.ts`: `isUniqueViolation`, `isForeignKeyViolation` (replace `P2002` checks).
- `src/client.ts`: `db`, `Db`, `Tx`. `@graffiti/db/node` is the same client for tests and scripts.
- `seed/*`: the seeds, imported as `@graffiti/db/seed/<name>`. `seed/reference-data.ts` holds the rows the old data migrations inserted (internal subscription claims, id counters, the site banner).

## Differences from the plan

- Column names stay camelCase (no `casing: 'snake_case'`). The existing database used camelCase columns and both ORMs had to read it during the port. Phase 2 can pick a casing when it generates the baseline migration.
- Builders import from `drizzle-orm/pg-core` and zod schemas from `drizzle-zod` 0.7.1 (zod 3). `void` 1.18.0 is younger than the repo's seven-day `minimumReleaseAge` (`void`, `@void/*` and `@voidzero-dev/*` are now excluded, but its `@cloudflare/*`, `miniflare`, `mysql2`, `ignore` and `@napi-rs/keyring` dependencies are not), and `void/drizzle-zod` produces zod 4 schemas, which don't mix with this repo's zod 3 schemas. P2-0 swaps both when the repo moves to zod 4.
- `numeric` columns (`Field.positionX`, `width`, ...) come back as strings, not `Decimal`. Wrap with `Number()` at the call site.
- Scalar list columns (`roles`, `events`, ...) are `NOT NULL`.

## Local setup

```bash
pnpm run db:push   # enables pg_trgm, then pushes the schema
pnpm run db:seed
```

`db:push` enables `pg_trgm` (two Recipient indexes use `gin_trgm_ops`) and pushes the schema. A database created by the old Prisma migrations already matches it. `db:seed` inserts the reference data (`seed/reference-data.ts`) and the initial seed. `pnpm run db:studio` opens Drizzle Studio.

## Prisma to Drizzle cookbook (historical)

Imports: `db`, `Tx` from `@graffiti/db`; tables from `@graffiti/db/schema`; operators from `drizzle-orm`. Table variables are the plural camelCase of the model (`envelopes`, `recipients`, `teamEmails`, `adminRuleMatches`).

| Prisma                                                                        | Drizzle                                                                                                                                                                                                              |
|
