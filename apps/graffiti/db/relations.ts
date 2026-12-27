import { relations } from "drizzle-orm";

import * as schema from "./schema/index";

export const usersRelations = relations(schema.users, ({ many, one }) => ({
  accounts: many(schema.accounts),
  sessions: many(schema.sessions),
  ownedEstates: many(schema.estates),
  estateMembers: many(schema.estateMembers),
  envelopes: many(schema.envelopes),
  securityAuditLogs: many(schema.userSecurityAuditLogs),
  siteSettings: many(schema.siteSettings),
  passkeys: many(schema.passkeys),
  twoFactors: many(schema.twoFactors),
  avatarImage: one(schema.avatarImages, {
    fields: [schema.users.avatarImageId],
    references: [schema.avatarImages.id],
  }),
}));

export const userSecurityAuditLogsRelations = relations(
  schema.userSecurityAuditLogs,
  ({ one }) => ({
    user: one(schema.users, {
      fields: [schema.userSecurityAuditLogs.userId],
      references: [schema.users.id],
    }),
  }),
);

export const passkeysRelations = relations(schema.passkeys, ({ one }) => ({
  user: one(schema.users, { fields: [schema.passkeys.userId], references: [schema.users.id] }),
}));

export const twoFactorsRelations = relations(schema.twoFactors, ({ one }) => ({
  user: one(schema.users, { fields: [schema.twoFactors.userId], references: [schema.users.id] }),
}));

export const estateMonthlyStatsRelations = relations(schema.estateMonthlyStats, ({ one }) => ({
  team: one(schema.estates, {
    fields: [schema.estateMonthlyStats.estateId],
    references: [schema.estates.id],
  }),
}));

export const accountsRelations = relations(schema.accounts, ({ one }) => ({
  user: one(schema.users, { fields: [schema.accounts.userId], references: [schema.users.id] }),
}));

export const sessionsRelations = relations(schema.sessions, ({ one }) => ({
  user: one(schema.users, { fields: [schema.sessions.userId], references: [schema.users.id] }),
}));

export const envelopesRelations = relations(schema.envelopes, ({ many, one }) => ({
  envelopeItems: many(schema.envelopeItems),
  recipients: many(schema.recipients),
  fields: many(schema.fields),
  auditLogs: many(schema.documentAuditLogs),
  user: one(schema.users, { fields: [schema.envelopes.userId], references: [schema.users.id] }),
  team: one(schema.estates, {
    fields: [schema.envelopes.estateId],
    references: [schema.estates.id],
  }),
  documentMeta: one(schema.documentMetas, {
    fields: [schema.envelopes.documentMetaId],
    references: [schema.documentMetas.id],
  }),
}));

export const envelopeItemsRelations = relations(schema.envelopeItems, ({ many, one }) => ({
  documentData: one(schema.documentDatas, {
    fields: [schema.envelopeItems.documentDataId],
    references: [schema.documentDatas.id],
  }),
  envelope: one(schema.envelopes, {
    fields: [schema.envelopeItems.envelopeId],
    references: [schema.envelopes.id],
  }),
  field: many(schema.fields),
}));

export const documentAuditLogsRelations = relations(schema.documentAuditLogs, ({ one }) => ({
  envelope: one(schema.envelopes, {
    fields: [schema.documentAuditLogs.envelopeId],
    references: [schema.envelopes.id],
  }),
}));

export const documentDatasRelations = relations(schema.documentDatas, ({ one }) => ({
  envelopeItem: one(schema.envelopeItems),
}));

export const documentMetasRelations = relations(schema.documentMetas, ({ one }) => ({
  envelope: one(schema.envelopes),
}));

export const recipientsRelations = relations(schema.recipients, ({ many, one }) => ({
  envelope: one(schema.envelopes, {
    fields: [schema.recipients.envelopeId],
    references: [schema.envelopes.id],
  }),
  user: one(schema.users, {
    fields: [schema.recipients.userId],
    references: [schema.users.id],
  }),
  fields: many(schema.fields),
  signatures: many(schema.signatures),
  cscCredential: one(schema.cscCredentials),
  cscSession: one(schema.cscSessions),
}));

export const fieldsRelations = relations(schema.fields, ({ one }) => ({
  envelopeItem: one(schema.envelopeItems, {
    fields: [schema.fields.envelopeItemId],
    references: [schema.envelopeItems.id],
  }),
  envelope: one(schema.envelopes, {
    fields: [schema.fields.envelopeId],
    references: [schema.envelopes.id],
  }),
  recipient: one(schema.recipients, {
    fields: [schema.fields.recipientId],
    references: [schema.recipients.id],
  }),
  signature: one(schema.signatures),
}));

export const signaturesRelations = relations(schema.signatures, ({ one }) => ({
  recipient: one(schema.recipients, {
    fields: [schema.signatures.recipientId],
    references: [schema.recipients.id],
  }),
  field: one(schema.fields, {
    fields: [schema.signatures.fieldId],
    references: [schema.fields.id],
  }),
}));

export const cscCredentialsRelations = relations(schema.cscCredentials, ({ one }) => ({
  recipient: one(schema.recipients, {
    fields: [schema.cscCredentials.recipientId],
    references: [schema.recipients.id],
  }),
}));

export const cscSessionsRelations = relations(schema.cscSessions, ({ one }) => ({
  recipient: one(schema.recipients, {
    fields: [schema.cscSessions.recipientId],
    references: [schema.recipients.id],
  }),
}));

export const estateMembersRelations = relations(schema.estateMembers, ({ one }) => ({
  user: one(schema.users, { fields: [schema.estateMembers.userId], references: [schema.users.id] }),
  team: one(schema.estates, {
    fields: [schema.estateMembers.estateId],
    references: [schema.estates.id],
  }),
}));

export const estateMemberInvitesRelations = relations(schema.estateMemberInvites, ({ one }) => ({
  team: one(schema.estates, {
    fields: [schema.estateMemberInvites.estateId],
    references: [schema.estates.id],
  }),
}));

export const estateGlobalSettingsRelations = relations(schema.estateGlobalSettings, ({ one }) => ({
  team: one(schema.estates),
}));

export const estateMapsRelations = relations(schema.estateMaps, ({ one }) => ({
  team: one(schema.estates, {
    fields: [schema.estateMaps.estateId],
    references: [schema.estates.id],
  }),
}));

export const estatesRelations = relations(schema.estates, ({ many, one }) => ({
  estateMap: one(schema.estateMaps),
  teamEmail: one(schema.estateEmails),
  emailVerification: one(schema.estateEmailVerifications),
  avatarImage: one(schema.avatarImages, {
    fields: [schema.estates.avatarImageId],
    references: [schema.avatarImages.id],
  }),
  envelopes: many(schema.envelopes),
  members: many(schema.estateMembers),
  invites: many(schema.estateMemberInvites),
  monthlyStats: many(schema.estateMonthlyStats),
  owner: one(schema.users, { fields: [schema.estates.ownerUserId], references: [schema.users.id] }),
  estateGlobalSettings: one(schema.estateGlobalSettings, {
    fields: [schema.estates.estateGlobalSettingsId],
    references: [schema.estateGlobalSettings.id],
  }),
}));

export const estateEmailsRelations = relations(schema.estateEmails, ({ one }) => ({
  team: one(schema.estates, {
    fields: [schema.estateEmails.estateId],
    references: [schema.estates.id],
  }),
}));

export const estateEmailVerificationsRelations = relations(
  schema.estateEmailVerifications,
  ({ one }) => ({
    team: one(schema.estates, {
      fields: [schema.estateEmailVerifications.estateId],
      references: [schema.estates.id],
    }),
  }),
);

export const siteSettingsRelations = relations(schema.siteSettings, ({ one }) => ({
  lastModifiedByUser: one(schema.users, {
    fields: [schema.siteSettings.lastModifiedByUserId],
    references: [schema.users.id],
  }),
}));

export const avatarImagesRelations = relations(schema.avatarImages, ({ many }) => ({
  team: many(schema.estates),
  user: many(schema.users),
}));

export const feedbackRelations = relations(schema.feedback, ({ many, one }) => ({
  sender: one(schema.users, {
    fields: [schema.feedback.senderId],
    references: [schema.users.id],
  }),
  files: many(schema.feedbackFiles),
}));

export const feedbackFilesRelations = relations(schema.feedbackFiles, ({ one }) => ({
  feedback: one(schema.feedback, {
    fields: [schema.feedbackFiles.feedbackId],
    references: [schema.feedback.id],
  }),
}));
