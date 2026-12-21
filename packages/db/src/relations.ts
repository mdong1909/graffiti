import { relations } from 'drizzle-orm';

import * as schema from './schema';

export const usersRelations = relations(schema.users, ({ many, one }) => ({
  accounts: many(schema.accounts),
  sessions: many(schema.sessions),
  ownedTeams: many(schema.teams),
  teamMembers: many(schema.teamMembers),
  folders: many(schema.folders),
  envelopes: many(schema.envelopes),
  securityAuditLogs: many(schema.userSecurityAuditLogs),
  webhooks: many(schema.webhooks),
  siteSettings: many(schema.siteSettings),
  passkeys: many(schema.passkeys),
  twoFactors: many(schema.twoFactors),
  avatarImage: one(schema.avatarImages, { fields: [schema.users.avatarImageId], references: [schema.avatarImages.id] }),
  adminTags: many(schema.adminTags, { relationName: 'AdminTagSubject' }),
  createdAdminTags: many(schema.adminTags, { relationName: 'AdminTagCreator' }),
}));

export const teamProfilesRelations = relations(schema.teamProfiles, ({ one }) => ({
  team: one(schema.teams, { fields: [schema.teamProfiles.teamId], references: [schema.teams.id] }),
}));

export const userSecurityAuditLogsRelations = relations(schema.userSecurityAuditLogs, ({ one }) => ({
  user: one(schema.users, { fields: [schema.userSecurityAuditLogs.userId], references: [schema.users.id] }),
}));

export const passkeysRelations = relations(schema.passkeys, ({ one }) => ({
  user: one(schema.users, { fields: [schema.passkeys.userId], references: [schema.users.id] }),
}));

export const twoFactorsRelations = relations(schema.twoFactors, ({ one }) => ({
  user: one(schema.users, { fields: [schema.twoFactors.userId], references: [schema.users.id] }),
}));

export const webhooksRelations = relations(schema.webhooks, ({ many, one }) => ({
  user: one(schema.users, { fields: [schema.webhooks.userId], references: [schema.users.id] }),
  team: one(schema.teams, { fields: [schema.webhooks.teamId], references: [schema.teams.id] }),
  webhookCalls: many(schema.webhookCalls),
}));

export const webhookCallsRelations = relations(schema.webhookCalls, ({ one }) => ({
  webhook: one(schema.webhooks, { fields: [schema.webhookCalls.webhookId], references: [schema.webhooks.id] }),
}));

export const teamClaimsRelations = relations(schema.teamClaims, ({ one }) => ({
  team: one(schema.teams),
}));

export const teamMonthlyStatsRelations = relations(schema.teamMonthlyStats, ({ one }) => ({
  team: one(schema.teams, {
    fields: [schema.teamMonthlyStats.teamId],
    references: [schema.teams.id],
  }),
}));

export const accountsRelations = relations(schema.accounts, ({ one }) => ({
  user: one(schema.users, { fields: [schema.accounts.userId], references: [schema.users.id] }),
}));

export const sessionsRelations = relations(schema.sessions, ({ one }) => ({
  user: one(schema.users, { fields: [schema.sessions.userId], references: [schema.users.id] }),
}));

export const foldersRelations = relations(schema.folders, ({ many, one }) => ({
  user: one(schema.users, { fields: [schema.folders.userId], references: [schema.users.id] }),
  team: one(schema.teams, { fields: [schema.folders.teamId], references: [schema.teams.id] }),
  parent: one(schema.folders, {
    fields: [schema.folders.parentId],
    references: [schema.folders.id],
    relationName: 'FolderToFolder',
  }),
  envelopes: many(schema.envelopes),
  subfolders: many(schema.folders, { relationName: 'FolderToFolder' }),
}));

export const envelopesRelations = relations(schema.envelopes, ({ many, one }) => ({
  envelopeItems: many(schema.envelopeItems),
  recipients: many(schema.recipients),
  fields: many(schema.fields),
  contents: many(schema.envelopeContents),
  shareLinks: many(schema.documentShareLinks),
  auditLogs: many(schema.documentAuditLogs),
  user: one(schema.users, { fields: [schema.envelopes.userId], references: [schema.users.id] }),
  team: one(schema.teams, { fields: [schema.envelopes.teamId], references: [schema.teams.id] }),
  folder: one(schema.folders, { fields: [schema.envelopes.folderId], references: [schema.folders.id] }),
  documentMeta: one(schema.documentMetas, {
    fields: [schema.envelopes.documentMetaId],
    references: [schema.documentMetas.id],
  }),
  envelopeAttachments: many(schema.envelopeAttachments),
}));

export const envelopeItemsRelations = relations(schema.envelopeItems, ({ many, one }) => ({
  documentData: one(schema.documentDatas, {
    fields: [schema.envelopeItems.documentDataId],
    references: [schema.documentDatas.id],
  }),
  envelope: one(schema.envelopes, { fields: [schema.envelopeItems.envelopeId], references: [schema.envelopes.id] }),
  field: many(schema.fields),
  contents: many(schema.envelopeContents),
}));

export const documentAuditLogsRelations = relations(schema.documentAuditLogs, ({ one }) => ({
  envelope: one(schema.envelopes, { fields: [schema.documentAuditLogs.envelopeId], references: [schema.envelopes.id] }),
}));

export const documentDatasRelations = relations(schema.documentDatas, ({ one }) => ({
  envelopeItem: one(schema.envelopeItems),
}));

export const documentMetasRelations = relations(schema.documentMetas, ({ one }) => ({
  envelope: one(schema.envelopes),
}));

export const envelopeAttachmentsRelations = relations(schema.envelopeAttachments, ({ one }) => ({
  envelope: one(schema.envelopes, {
    fields: [schema.envelopeAttachments.envelopeId],
    references: [schema.envelopes.id],
  }),
}));

export const recipientsRelations = relations(schema.recipients, ({ many, one }) => ({
  envelope: one(schema.envelopes, { fields: [schema.recipients.envelopeId], references: [schema.envelopes.id] }),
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
  envelope: one(schema.envelopes, { fields: [schema.fields.envelopeId], references: [schema.envelopes.id] }),
  recipient: one(schema.recipients, { fields: [schema.fields.recipientId], references: [schema.recipients.id] }),
  signature: one(schema.signatures),
}));

export const envelopeContentsRelations = relations(schema.envelopeContents, ({ one }) => ({
  envelopeItem: one(schema.envelopeItems, {
    fields: [schema.envelopeContents.envelopeItemId],
    references: [schema.envelopeItems.id],
  }),
  envelope: one(schema.envelopes, { fields: [schema.envelopeContents.envelopeId], references: [schema.envelopes.id] }),
  dataContent: one(schema.dataContents, {
    fields: [schema.envelopeContents.dataContentId],
    references: [schema.dataContents.id],
  }),
}));

export const dataContentsRelations = relations(schema.dataContents, ({ many }) => ({
  envelopeContents: many(schema.envelopeContents),
}));

export const signaturesRelations = relations(schema.signatures, ({ one }) => ({
  recipient: one(schema.recipients, { fields: [schema.signatures.recipientId], references: [schema.recipients.id] }),
  field: one(schema.fields, { fields: [schema.signatures.fieldId], references: [schema.fields.id] }),
}));

export const cscCredentialsRelations = relations(schema.cscCredentials, ({ one }) => ({
  recipient: one(schema.recipients, {
    fields: [schema.cscCredentials.recipientId],
    references: [schema.recipients.id],
  }),
}));

export const cscSessionsRelations = relations(schema.cscSessions, ({ one }) => ({
  recipient: one(schema.recipients, { fields: [schema.cscSessions.recipientId], references: [schema.recipients.id] }),
}));

export const documentShareLinksRelations = relations(schema.documentShareLinks, ({ one }) => ({
  envelope: one(schema.envelopes, {
    fields: [schema.documentShareLinks.envelopeId],
    references: [schema.envelopes.id],
  }),
}));

export const teamMembersRelations = relations(schema.teamMembers, ({ one }) => ({
  user: one(schema.users, { fields: [schema.teamMembers.userId], references: [schema.users.id] }),
  team: one(schema.teams, { fields: [schema.teamMembers.teamId], references: [schema.teams.id] }),
}));

export const teamMemberInvitesRelations = relations(schema.teamMemberInvites, ({ one }) => ({
  team: one(schema.teams, { fields: [schema.teamMemberInvites.teamId], references: [schema.teams.id] }),
}));

export const teamGlobalSettingsRelations = relations(schema.teamGlobalSettings, ({ one }) => ({
  team: one(schema.teams),
}));

export const teamsRelations = relations(schema.teams, ({ many, one }) => ({
  teamEmail: one(schema.teamEmails),
  emailVerification: one(schema.teamEmailVerifications),
  avatarImage: one(schema.avatarImages, { fields: [schema.teams.avatarImageId], references: [schema.avatarImages.id] }),
  profile: one(schema.teamProfiles),
  envelopes: many(schema.envelopes),
  folders: many(schema.folders),
  webhooks: many(schema.webhooks),
  members: many(schema.teamMembers),
  invites: many(schema.teamMemberInvites),
  monthlyStats: many(schema.teamMonthlyStats),
  adminTags: many(schema.adminTags),
  owner: one(schema.users, { fields: [schema.teams.ownerUserId], references: [schema.users.id] }),
  teamGlobalSettings: one(schema.teamGlobalSettings, {
    fields: [schema.teams.teamGlobalSettingsId],
    references: [schema.teamGlobalSettings.id],
  }),
  teamClaim: one(schema.teamClaims, {
    fields: [schema.teams.teamClaimId],
    references: [schema.teamClaims.id],
  }),
  teamAuthenticationPortal: one(schema.teamAuthenticationPortals, {
    fields: [schema.teams.teamAuthenticationPortalId],
    references: [schema.teamAuthenticationPortals.id],
  }),
}));

export const teamEmailsRelations = relations(schema.teamEmails, ({ one }) => ({
  team: one(schema.teams, { fields: [schema.teamEmails.teamId], references: [schema.teams.id] }),
}));

export const teamEmailVerificationsRelations = relations(schema.teamEmailVerifications, ({ one }) => ({
  team: one(schema.teams, { fields: [schema.teamEmailVerifications.teamId], references: [schema.teams.id] }),
}));

export const siteSettingsRelations = relations(schema.siteSettings, ({ one }) => ({
  lastModifiedByUser: one(schema.users, {
    fields: [schema.siteSettings.lastModifiedByUserId],
    references: [schema.users.id],
  }),
}));

export const avatarImagesRelations = relations(schema.avatarImages, ({ many }) => ({
  team: many(schema.teams),
  user: many(schema.users),
}));

export const teamAuthenticationPortalsRelations = relations(schema.teamAuthenticationPortals, ({ one }) => ({
  team: one(schema.teams),
}));

export const adminTagsRelations = relations(schema.adminTags, ({ one }) => ({
  user: one(schema.users, {
    fields: [schema.adminTags.userId],
    references: [schema.users.id],
    relationName: 'AdminTagSubject',
  }),
  team: one(schema.teams, {
    fields: [schema.adminTags.teamId],
    references: [schema.teams.id],
  }),
  createdByUser: one(schema.users, {
    fields: [schema.adminTags.createdByUserId],
    references: [schema.users.id],
    relationName: 'AdminTagCreator',
  }),
}));
