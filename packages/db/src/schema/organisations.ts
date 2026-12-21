import { boolean, index, integer, jsonb, pgTable, text, timestamp, unique } from 'drizzle-orm/pg-core';
import { nanoid } from 'nanoid';

import type * as JsonTypes from '../json-types';
import { users } from './auth-tables';
import {
  documentVisibilityEnum,
  organisationGroupTypeEnum,
  organisationMemberInviteStatusEnum,
  organisationMemberRoleEnum,
  organisationTypeEnum,
} from './enums';
import { avatarImages } from './users';

export const organisations = pgTable(
  'Organisation',
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    type: organisationTypeEnum().notNull(),
    name: text().notNull(),
    url: text().notNull().unique(),
    avatarImageId: text().references(() => avatarImages.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    organisationClaimId: text()
      .notNull()
      .unique()
      .references(() => organisationClaims.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    ownerUserId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    organisationGlobalSettingsId: text()
      .notNull()
      .unique()
      .references(() => organisationGlobalSettings.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    organisationAuthenticationPortalId: text()
      .notNull()
      .unique()
      .references(() => organisationAuthenticationPortals.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  },
  (t) => [index('Organisation_name_idx').on(t.name), index('Organisation_ownerUserId_idx').on(t.ownerUserId)],
);

export const organisationMembers = pgTable(
  'OrganisationMember',
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    organisationId: text()
      .notNull()
      .references(() => organisations.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  },
  (t) => [
    unique('OrganisationMember_userId_organisationId_key').on(t.userId, t.organisationId),
    index('OrganisationMember_organisationId_idx').on(t.organisationId),
  ],
);

export const organisationMemberInvites = pgTable('OrganisationMemberInvite', {
  id: text().primaryKey(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  email: text().notNull(),
  token: text().notNull().unique(),
  status: organisationMemberInviteStatusEnum().notNull().default('PENDING'),
  organisationId: text()
    .notNull()
    .references(() => organisations.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  organisationRole: organisationMemberRoleEnum().notNull(),
});

export const organisationGroups = pgTable(
  'OrganisationGroup',
  {
    id: text().primaryKey(),
    name: text(),
    type: organisationGroupTypeEnum().notNull(),
    organisationRole: organisationMemberRoleEnum().notNull(),
    organisationId: text()
      .notNull()
      .references(() => organisations.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  },
  (t) => [index('OrganisationGroup_organisationId_idx').on(t.organisationId)],
);

export const organisationGroupMembers = pgTable(
  'OrganisationGroupMember',
  {
    id: text().primaryKey(),
    groupId: text()
      .notNull()
      .references(() => organisationGroups.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    organisationMemberId: text()
      .notNull()
      .references(() => organisationMembers.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  },
  (t) => [
    unique('OrganisationGroupMember_organisationMemberId_groupId_key').on(t.organisationMemberId, t.groupId),
    index('OrganisationGroupMember_groupId_idx').on(t.groupId),
    index('OrganisationGroupMember_organisationMemberId_idx').on(t.organisationMemberId),
  ],
);

export const organisationGlobalSettings = pgTable('OrganisationGlobalSettings', {
  id: text().primaryKey(),
  documentVisibility: documentVisibilityEnum().notNull().default('EVERYONE'),
  documentLanguage: text().notNull().default('en'),
  includeSenderDetails: boolean().notNull().default(true),
  includeSigningCertificate: boolean().notNull().default(true),
  includeAuditLog: boolean().notNull().default(false),
  documentTimezone: text(),
  documentDateFormat: text().notNull().default('yyyy-MM-dd hh:mm a'),
  delegateDocumentOwnership: boolean().notNull().default(false),
  allowDocumentRejection: boolean().notNull().default(true),
  typedSignatureEnabled: boolean().notNull().default(true),
  uploadSignatureEnabled: boolean().notNull().default(true),
  drawSignatureEnabled: boolean().notNull().default(true),
  defaultRecipients: jsonb().$type<Array<JsonTypes.DefaultRecipient>>(),
  emailReplyTo: text(),
  emailDocumentSettings: jsonb().$type<JsonTypes.DocumentEmailSettings>().notNull(),
  brandingEnabled: boolean().notNull().default(false),
  brandingLogo: text().notNull().default(''),
  brandingUrl: text().notNull().default(''),
  brandingCompanyDetails: text().notNull().default(''),
  brandingColors: jsonb().$type<JsonTypes.TCssVarsSchema>(),
  brandingCss: text().notNull().default(''),
  envelopeExpirationPeriod: jsonb().$type<JsonTypes.EnvelopeExpirationPeriod>(),
  reminderSettings: jsonb().$type<JsonTypes.EnvelopeReminderSettings>(),
  aiFeaturesEnabled: boolean().notNull().default(false),
});

export const organisationAuthenticationPortals = pgTable('OrganisationAuthenticationPortal', {
  id: text().primaryKey(),
  enabled: boolean().notNull().default(false),
  clientId: text().notNull().default(''),
  clientSecret: text().notNull().default(''),
  wellKnownUrl: text().notNull().default(''),
  defaultOrganisationRole: organisationMemberRoleEnum().notNull().default('MEMBER'),
  autoProvisionUsers: boolean().notNull().default(true),
  allowedDomains: text().array().notNull().default([]),
  allowPersonalOrganisations: boolean().notNull().default(false),
});

export const subscriptionClaims = pgTable('SubscriptionClaim', {
  id: text()
    .primaryKey()
    .$defaultFn(() => nanoid()),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: 'date' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  name: text().notNull(),
  locked: boolean().notNull().default(false),
  teamCount: integer().notNull(),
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

export const organisationClaims = pgTable('OrganisationClaim', {
  id: text().primaryKey(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp({ precision: 3, mode: 'date' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
  originalSubscriptionClaimId: text(),
  teamCount: integer().notNull(),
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

export const organisationMonthlyStats = pgTable(
  'OrganisationMonthlyStat',
  {
    id: text().primaryKey(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp({ precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
    organisationId: text()
      .notNull()
      .references(() => organisations.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    period: text().notNull(),
    documentCount: integer().notNull().default(0),
    emailCount: integer().notNull().default(0),
    apiCount: integer().notNull().default(0),
    emailReports: integer().notNull().default(0),
  },
  (t) => [
    unique('OrganisationMonthlyStat_organisationId_period_key').on(t.organisationId, t.period),
    index('OrganisationMonthlyStat_organisationId_idx').on(t.organisationId),
  ],
);
