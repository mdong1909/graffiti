import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";

import type * as JsonTypes from "../json-types";
import { users } from "./auth-tables";
import {
  documentVisibilityEnum,
  teamMemberInviteStatusEnum,
  teamMemberRoleEnum,
  teamTypeEnum,
} from "./enums";
import { avatarImages } from "./users";

export const teams = pgTable(
  "Team",
  {
    id: serial().primaryKey(),
    type: teamTypeEnum().notNull(),
    name: text().notNull(),
    url: text().notNull().unique(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    avatarImageId: text().references(() => avatarImages.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    ownerUserId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    teamGlobalSettingsId: text()
      .notNull()
      .unique()
      .references(() => teamGlobalSettings.id, { onDelete: "restrict", onUpdate: "cascade" }),
    teamClaimId: text()
      .notNull()
      .unique()
      .references(() => teamClaims.id, { onDelete: "restrict", onUpdate: "cascade" }),
    teamAuthenticationPortalId: text()
      .notNull()
      .unique()
      .references(() => teamAuthenticationPortals.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
  },
  (t) => [index("Team_name_idx").on(t.name), index("Team_ownerUserId_idx").on(t.ownerUserId)],
);

export const teamMembers = pgTable(
  "TeamMember",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    role: teamMemberRoleEnum().notNull(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [
    unique("TeamMember_userId_teamId_key").on(t.userId, t.teamId),
    index("TeamMember_teamId_idx").on(t.teamId),
  ],
);

export const teamMemberInvites = pgTable(
  "TeamMemberInvite",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    email: text().notNull(),
    token: text().notNull().unique(),
    status: teamMemberInviteStatusEnum().notNull().default("PENDING"),
    role: teamMemberRoleEnum().notNull(),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [index("TeamMemberInvite_teamId_idx").on(t.teamId)],
);

export const teamEmails = pgTable("TeamEmail", {
  teamId: integer()
    .primaryKey()
    .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  name: text().notNull(),
  email: text().notNull().unique(),
});

export const teamEmailVerifications = pgTable("TeamEmailVerification", {
  teamId: integer()
    .primaryKey()
    .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
  name: text().notNull(),
  email: text().notNull(),
  token: text().notNull().unique(),
  completed: boolean().notNull().default(false),
  expiresAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
});

export const teamGlobalSettings = pgTable("TeamGlobalSettings", {
  id: text().primaryKey(),
  documentVisibility: documentVisibilityEnum().notNull().default("EVERYONE"),
  documentLanguage: text().notNull().default("en"),
  includeSenderDetails: boolean().notNull().default(true),
  includeSigningCertificate: boolean().notNull().default(true),
  includeAuditLog: boolean().notNull().default(false),
  documentTimezone: text(),
  documentDateFormat: text().notNull().default("yyyy-MM-dd hh:mm a"),
  delegateDocumentOwnership: boolean().notNull().default(false),
  allowDocumentRejection: boolean().notNull().default(true),
  typedSignatureEnabled: boolean().notNull().default(true),
  uploadSignatureEnabled: boolean().notNull().default(true),
  drawSignatureEnabled: boolean().notNull().default(true),
  defaultRecipients: jsonb().$type<Array<JsonTypes.DefaultRecipient>>(),
  emailReplyTo: text(),
  emailDocumentSettings: jsonb().$type<JsonTypes.DocumentEmailSettings>().notNull(),
  brandingEnabled: boolean().notNull().default(false),
  brandingLogo: text().notNull().default(""),
  brandingUrl: text().notNull().default(""),
  brandingCompanyDetails: text().notNull().default(""),
  brandingColors: jsonb().$type<JsonTypes.TCssVarsSchema>(),
  brandingCss: text().notNull().default(""),
  envelopeExpirationPeriod: jsonb().$type<JsonTypes.EnvelopeExpirationPeriod>(),
  reminderSettings: jsonb().$type<JsonTypes.EnvelopeReminderSettings>(),
  aiFeaturesEnabled: boolean().notNull().default(false),
});

export const teamAuthenticationPortals = pgTable("TeamAuthenticationPortal", {
  id: text().primaryKey(),
  enabled: boolean().notNull().default(false),
  clientId: text().notNull().default(""),
  clientSecret: text().notNull().default(""),
  wellKnownUrl: text().notNull().default(""),
  defaultTeamRole: teamMemberRoleEnum().notNull().default("MEMBER"),
  autoProvisionUsers: boolean().notNull().default(true),
  allowedDomains: text().array().notNull().default([]),
  allowPersonalTeams: boolean().notNull().default(false),
});

export const subscriptionClaims = pgTable("SubscriptionClaim", {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  name: text().notNull(),
  locked: boolean().notNull().default(false),
  memberCount: integer().notNull(),
  envelopeItemCount: integer().notNull(),
  recipientCount: integer().notNull(),
  envelopeContentCount: integer().notNull(),
  envelopeContentImageCount: integer().notNull(),
  flags: jsonb().$type<JsonTypes.ClaimFlags>().notNull(),
  documentRateLimits: jsonb().$type<JsonTypes.RateLimitArray>().notNull(),
  documentQuota: integer(),
  emailRateLimits: jsonb().$type<JsonTypes.RateLimitArray>().notNull(),
  emailQuota: integer(),
  apiRateLimits: jsonb().$type<JsonTypes.RateLimitArray>().notNull(),
  apiQuota: integer(),
});

export const teamClaims = pgTable("TeamClaim", {
  id: text().primaryKey(),
  createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  originalSubscriptionClaimId: text(),
  memberCount: integer().notNull(),
  envelopeItemCount: integer().notNull(),
  recipientCount: integer().notNull(),
  envelopeContentCount: integer().notNull(),
  envelopeContentImageCount: integer().notNull(),
  flags: jsonb().$type<JsonTypes.ClaimFlags>().notNull(),
  documentRateLimits: jsonb().$type<JsonTypes.RateLimitArray>().notNull(),
  documentQuota: integer(),
  emailRateLimits: jsonb().$type<JsonTypes.RateLimitArray>().notNull(),
  emailQuota: integer(),
  apiRateLimits: jsonb().$type<JsonTypes.RateLimitArray>().notNull(),
  apiQuota: integer(),
});

export const teamMonthlyStats = pgTable(
  "TeamMonthlyStat",
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    period: text().notNull(),
    documentCount: integer().notNull().default(0),
    emailCount: integer().notNull().default(0),
    apiCount: integer().notNull().default(0),
    emailReports: integer().notNull().default(0),
  },
  (t) => [
    unique("TeamMonthlyStat_teamId_period_key").on(t.teamId, t.period),
    index("TeamMonthlyStat_teamId_idx").on(t.teamId),
  ],
);
