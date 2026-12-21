# @graffiti/db

Drizzle schema, relations, client, enums, types and seeds. Migrations live in `apps/graffiti/db/migrations` and run through `void db`.

## Layout

- `src/schema/*.ts`: one file per domain, plus `enums.ts` (pgEnums built from `src/enums.ts`) and `custom-types.ts` (`bytea`).
- `src/relations.ts`: a `relations()` call per model, named so `with: { recipients: true }` reads like `include`.
- `src/enums.ts`: client-safe const objects with the original enum names and values. It imports no drizzle, so browser bundles can use it.
- `src/types.ts`: row types named like the original models (`Envelope`, `Recipient`, ...) and a few composed helpers.
- `src/zod.ts`: `{Model}Schema` and `{Enum}Schema` under the names the generated zod used.
- `src/errors.ts`: `isUniqueViolation`, `isForeignKeyViolation`.
- `src/client.ts`: `db`, `Db`, `Tx`. `@graffiti/db/node` is the same client for tests and scripts.
- `seed/*`: the seeds, imported as `@graffiti/db/seed/<name>`. `seed/reference-data.ts` holds the rows the old data migrations inserted (internal subscription claims, id counters, the site banner).

## Local setup

`pnpm run dx:up` starts Postgres. `void db seed`, run in `apps/graffiti`, resets the database, applies the migrations and runs `db/seed.ts`.
