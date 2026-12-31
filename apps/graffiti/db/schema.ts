// Every table except Better Auth's: Void generates `user`, `session`, `account`, `twoFactor`,
// `passkey` and the rest from `auth.ts`, and `void db generate` adds them to the migration.
// `schema/auth-tables.ts` mirrors the ones our queries read, so it must not be exported here too.
// Relations come along so `db.query.*` from `void/db` can follow them, as the Node client does.
export * from "./schema/enums";
export * from "./schema/ai-access";
export * from "./schema/documents";
export * from "./schema/envelopes";
export * from "./schema/equipment";
export * from "./schema/equipment-categories";
export * from "./schema/events";
export * from "./schema/feed";
export * from "./schema/feedback";
export * from "./schema/fields";
export * from "./schema/files";
export * from "./schema/identity-confirmations";
export * from "./schema/issues";
export * from "./schema/maps";
export * from "./schema/misc";
export * from "./schema/notifications";
export * from "./schema/projects";
export * from "./schema/recipients";
export * from "./schema/searches";
export * from "./schema/estates";
export * from "./schema/tenders";
export * from "./schema/users";
export * from "./schema/vendor-categories";
export * from "./schema/vendor-comments";
export * from "./schema/vendors";
export * from "./relations";
export * from "./schema/tag-decisions";
