import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, unique } from 'drizzle-orm/pg-core';

import type * as JsonTypes from '../json-types';
import { documentVisibilityEnum, teamMemberRoleEnum } from './enums';
import { organisationGroups, organisations } from './organisations';
import { avatarImages } from './users';

export const teams = pgTable(
  'Team',
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    url: text().notNull().unique(),
    createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
    avatarImageId: text().references(() => avatarImages.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    organisationId: text()
      .notNull()
      .references(() => organisations.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    teamGlobalSettingsId: text()
      .notNull()
      .unique()
      .references(() => teamGlobalSettings.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  },
  (t) => [index('Team_name_idx').on(t.name), index('Team_organisationId_idx').on(t.organisationId)],
);

export const teamGroups = pgTable(
  'TeamGroup',
  {
    id: text().primaryKey(),
    organisationGroupId: text()
      .notNull()
      .references(() => organisationGroups.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    teamRole: teamMemberRoleEnum().notNull(),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  },
  (t) => [
    unique('TeamGroup_teamId_organisationGroupId_key').on(t.teamId, t.organisationGroupId),
    index('TeamGroup_teamId_idx').on(t.teamId),
    index('TeamGroup_organisationGroupId_idx').on(t.organisationGroupId),
  ],
);

export const teamEmails = pgTable('TeamEmail', {
  teamId: integer()
    .primaryKey()
    .references(() => teams.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
  name: text().notNull(),
  email: text().notNull().unique(),
});

export const teamEmailVerifications = pgTable('TeamEmailVerification', {
  teamId: integer()
    .primaryKey()
    .references(() => teams.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  name: text().notNull(),
  email: text().notNull(),
  token: text().notNull().unique(),
  completed: boolean().notNull().default(false),
  expiresAt: timestamp({ precision: 3, mode: 'date' }).notNull(),
  createdAt: timestamp({ precision: 3, mode: 'date' }).notNull().defaultNow(),
});

export const teamGlobalSettings = pgTable('TeamGlobalSettings', {
  id: text().primaryKey(),
  documentVisibility: documentVisibilityEnum(),
  documentLanguage: text(),
  documentTimezone: text(),
  documentDateFormat: text(),
  delegateDocumentOwnership: boolean(),
  allowDocumentRejection: boolean(),
  includeSenderDetails: boolean(),
  includeSigningCertificate: boolean(),
  includeAuditLog: boolean(),
  typedSignatureEnabled: boolean(),
  uploadSignatureEnabled: boolean(),
  drawSignatureEnabled: boolean(),
  defaultRecipients: jsonb().$type<Array<JsonTypes.DefaultRecipient>>(),
  emailReplyTo: text(),
  emailDocumentSettings: jsonb().$type<JsonTypes.DocumentEmailSettingsNullable>(),
  brandingEnabled: boolean(),
  brandingLogo: text(),
  brandingUrl: text(),
  brandingCompanyDetails: text(),
  brandingColors: jsonb().$type<JsonTypes.TCssVarsSchema>(),
  brandingCss: text(),
  envelopeExpirationPeriod: jsonb().$type<JsonTypes.EnvelopeExpirationPeriod>(),
  reminderSettings: jsonb().$type<JsonTypes.EnvelopeReminderSettings>(),
  aiFeaturesEnabled: boolean(),
});
