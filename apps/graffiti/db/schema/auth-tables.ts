// Better Auth's tables, as `void prepare` generates them into `apps/graffiti/.void/better-auth-schema.ts`.
// Void owns the real definitions and the migration for them. That file does not exist on a fresh clone,
// so these mirror the columns our code reads and writes. `apps/graffiti/db/auth-schema.check.ts` fails the typecheck when a
// mirror drifts from the generated table. Change `apps/graffiti/auth.ts`, run `void prepare`, then
// update the mirror to match.
import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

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

export const oauthClients = pgTable(
  "oauthClient",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    clientId: text("clientId").notNull().unique(),
    clientSecret: text("clientSecret"),
    clientDiscoveryId: text("clientDiscoveryId"),
    disabled: boolean("disabled").$defaultFn(() => false),
    skipConsent: boolean("skipConsent"),
    enableEndSession: boolean("enableEndSession"),
    subjectType: text("subjectType"),
    scopes: jsonb("scopes"),
    clientCredentialsScopes: jsonb("clientCredentialsScopes"),
    userId: integer("userId").references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestampColumn("createdAt"),
    updatedAt: timestampColumn("updatedAt"),
    name: text("name"),
    uri: text("uri"),
    icon: text("icon"),
    contacts: jsonb("contacts"),
    tos: text("tos"),
    policy: text("policy"),
    softwareId: text("softwareId"),
    softwareVersion: text("softwareVersion"),
    softwareStatement: text("softwareStatement"),
    redirectUris: jsonb("redirectUris").notNull(),
    postLogoutRedirectUris: jsonb("postLogoutRedirectUris"),
    backchannelLogoutUri: text("backchannelLogoutUri"),
    backchannelLogoutSessionRequired: boolean("backchannelLogoutSessionRequired"),
    tokenEndpointAuthMethod: text("tokenEndpointAuthMethod"),
    applicationType: text("applicationType"),
    jwks: text("jwks"),
    jwksUri: text("jwksUri"),
    grantTypes: jsonb("grantTypes"),
    responseTypes: jsonb("responseTypes"),
    requirePKCE: boolean("requirePKCE"),
    dpopBoundAccessTokens: boolean("dpopBoundAccessTokens").$defaultFn(() => false),
    referenceId: text("referenceId"),
    metadata: jsonb("metadata"),
  },
  (table) => [index("oauthClient_userId_idx").on(table.userId)],
);

export const oauthConsents = pgTable(
  "oauthConsent",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: "cascade" }),
    userId: integer("userId").references(() => users.id, { onDelete: "cascade" }),
    referenceId: text("referenceId"),
    resources: jsonb("resources"),
    requestedUserInfoClaims: jsonb("requestedUserInfoClaims"),
    scopes: jsonb("scopes").notNull(),
    createdAt: timestampColumn("createdAt").notNull(),
    updatedAt: timestampColumn("updatedAt").notNull(),
  },
  (table) => [
    index("oauthConsent_clientId_idx").on(table.clientId),
    index("oauthConsent_userId_idx").on(table.userId),
  ],
);

export const oauthRefreshTokens = pgTable(
  "oauthRefreshToken",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity().notNull(),
    token: text("token").notNull().unique(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthClients.clientId, { onDelete: "cascade" }),
    sessionId: integer("sessionId").references(() => sessions.id, { onDelete: "set null" }),
    userId: integer("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    referenceId: text("referenceId"),
    authorizationCodeId: text("authorizationCodeId"),
    resources: jsonb("resources"),
    requestedUserInfoClaims: jsonb("requestedUserInfoClaims"),
    expiresAt: timestampColumn("expiresAt").notNull(),
    createdAt: timestampColumn("createdAt").notNull(),
    revoked: timestampColumn("revoked"),
    rotatedAt: timestampColumn("rotatedAt"),
    rotationReplayResponse: text("rotationReplayResponse"),
    rotationReplayExpiresAt: timestampColumn("rotationReplayExpiresAt"),
    authTime: timestampColumn("authTime"),
    confirmation: jsonb("confirmation"),
    scopes: jsonb("scopes").notNull(),
  },
  (table) => [
    index("oauthRefreshToken_clientId_idx").on(table.clientId),
    index("oauthRefreshToken_sessionId_idx").on(table.sessionId),
    index("oauthRefreshToken_userId_idx").on(table.userId),
    index("oauthRefreshToken_authorizationCodeId_idx").on(table.authorizationCodeId),
  ],
);
