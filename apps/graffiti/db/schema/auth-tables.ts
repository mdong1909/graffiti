// Better Auth's tables, as `void prepare` generates them into `apps/graffiti/.void/better-auth-schema.ts`.
// Void owns the real definitions and the migration for them. That file does not exist on a fresh clone,
// so these mirror the columns our code reads and writes. `apps/graffiti/db/auth-schema.check.ts` fails the typecheck when a
// mirror drifts from the generated table. Change `apps/graffiti/auth.ts`, run `void prepare`, then
// update the mirror to match.
import { boolean, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const timestampColumn = (name: string) => timestamp(name, { mode: "date", withTimezone: true });

export const users = pgTable("user", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified")
    .notNull()
    .$defaultFn(() => false),
  image: text("image"),
  createdAt: timestampColumn("createdAt").notNull(),
  updatedAt: timestampColumn("updatedAt")
    .notNull()
    .$onUpdate(() => new Date()),
  role: text("role"),
  banned: boolean("banned").$defaultFn(() => false),
  banReason: text("banReason"),
  banExpires: timestampColumn("banExpires"),
  twoFactorEnabled: boolean("twoFactorEnabled").$defaultFn(() => false),
  signature: text("signature"),
  avatarImageId: text("avatarImageId"),
  lastSignedIn: timestampColumn("lastSignedIn"),
  source: text("source"),
  whatsappNumber: text("whatsappNumber"),
});

export const sessions = pgTable(
  "session",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    expiresAt: timestampColumn("expiresAt").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestampColumn("createdAt").notNull(),
    updatedAt: timestampColumn("updatedAt")
      .notNull()
      .$onUpdate(() => new Date()),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonatedBy"),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const accounts = pgTable(
  "account",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: timestampColumn("accessTokenExpiresAt"),
    refreshTokenExpiresAt: timestampColumn("refreshTokenExpiresAt"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestampColumn("createdAt").notNull(),
    updatedAt: timestampColumn("updatedAt")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const twoFactors = pgTable(
  "twoFactor",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    secret: text("secret").notNull(),
    backupCodes: text("backupCodes").notNull(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    verified: boolean("verified").$defaultFn(() => true),
    failedVerificationCount: integer("failedVerificationCount").$defaultFn(() => 0),
    lockedUntil: timestampColumn("lockedUntil"),
  },
  (table) => [
    index("twoFactor_secret_idx").on(table.secret),
    index("twoFactor_userId_idx").on(table.userId),
  ],
);

export const passkeys = pgTable(
  "passkey",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    name: text("name"),
    publicKey: text("publicKey").notNull(),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialID: text("credentialID").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("deviceType").notNull(),
    backedUp: boolean("backedUp").notNull(),
    transports: text("transports"),
    createdAt: timestampColumn("createdAt"),
    aaguid: text("aaguid"),
  },
  (table) => [
    index("passkey_userId_idx").on(table.userId),
    index("passkey_credentialID_idx").on(table.credentialID),
  ],
);

export const verifications = pgTable("verification", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestampColumn("expiresAt").notNull(),
  createdAt: timestampColumn("createdAt").notNull(),
  updatedAt: timestampColumn("updatedAt")
    .notNull()
    .$onUpdate(() => new Date()),
});
