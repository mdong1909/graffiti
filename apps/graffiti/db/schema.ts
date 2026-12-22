// Every table except Better Auth's: Void generates `user`, `session`, `account`, `twoFactor`,
// `passkey` and the rest from `auth.ts`, and `void db generate` adds them to the migration.
// `packages/db` mirrors the ones package code reads (`src/schema/auth-tables.ts`), so they must not
// be exported here too. Relations come along so `db.query.*` from `void/db` can follow them, as the
// Node client does.
export * from "@graffiti/db/schema/app";
export * from "@graffiti/db/relations";
