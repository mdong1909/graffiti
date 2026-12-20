import { relations } from 'drizzle-orm';

import * as schema from './schema';

export const usersRelations = relations(schema.users, ({ many, one }) => ({
  accounts: many(schema.accounts),
  sessions: many(schema.sessions),
  passwordResetTokens: many(schema.passwordResetTokens),
  ownedOrganisations: many(schema.organisations),
  organisationMember: many(schema.organisationMembers),
  folders: many(schema.folders),
  envelopes: many(schema.envelopes),
  verificationTokens: many(schema.verificationTokens),
  securityAuditLogs: many(schema.userSecurityAuditLogs),
  webhooks: many(schema.webhooks),
  siteSettings: many(schema.siteSettings),
  passkeys: many(schema.passkeys),
  avatarImage: one(schema.avatarImages, { fields: [schema.users.avatarImageId], references: [schema.avatarImages.id] }),
  adminRuleMatches: many(schema.adminRuleMatches),
  adminTags: many(schema.adminTags, { relationName: 'AdminTagSubject' }),
  createdAdminTags: many(schema.adminTags, { relationName: 'AdminTagCreator' }),
}));

export const teamProfilesRelations = relations(schema.teamProfiles, ({ one }) => ({
  team: one(schema.teams, { fields: [schema.teamProfiles.teamId], references: [schema.teams.id] }),
}));

export const userSecurityAuditLogsRelations = relations(schema.userSecurityAuditLogs, ({ one }) => ({
  user: one(schema.users, { fields: [schema.userSecurityAuditLogs.userId], references: [schema.users.id] }),
}));

export const passwordResetTokensRelations = relations(schema.passwordResetTokens, ({ one }) => ({
  user: one(schema.users, { fields: [schema.passwordResetTokens.userId], references: [schema.users.id] }),
}));

export const passkeysRelations = relations(schema.passkeys, ({ one }) => ({
  user: one(schema.users, { fields: [schema.passkeys.userId], references: [schema.users.id] }),
}));

export const verificationTokensRelations = relations(schema.verificationTokens, ({ one }) => ({
  user: one(schema.users, { fields: [schema.verificationTokens.userId], references: [schema.users.id] }),
}));

export const webhooksRelations = relations(schema.webhooks, ({ many, one }) => ({
  user: one(schema.users, { fields: [schema.webhooks.userId], references: [schema.users.id] }),
  team: one(schema.teams, { fields: [schema.webhooks.teamId], references: [schema.teams.id] }),
  webhookCalls: many(schema.webhookCalls),
}));

export const webhookCallsRelations = relations(schema.webhookCalls, ({ one }) => ({
  webhook: one(schema.webhooks, { fields: [schema.webhookCalls.webhookId], references: [schema.webhooks.id] }),
}));

export const organisationClaimsRelations = relations(schema.organisationClaims, ({ one }) => ({
  organisation: one(schema.organisations),
}));

export const organisationMonthlyStatsRelations = relations(schema.organisationMonthlyStats, ({ one }) => ({
  organisation: one(schema.organisations, {
    fields: [schema.organisationMonthlyStats.organisationId],
    references: [schema.organisations.id],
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

export const organisationsRelations = relations(schema.organisations, ({ many, one }) => ({
  organisationClaim: one(schema.organisationClaims, {
    fields: [schema.organisations.organisationClaimId],
    references: [schema.organisationClaims.id],
  }),
  members: many(schema.organisationMembers),
  invites: many(schema.organisationMemberInvites),
  groups: many(schema.organisationGroups),
  teams: many(schema.teams),
  monthlyStats: many(schema.organisationMonthlyStats),
  adminTags: many(schema.adminTags),
  avatarImage: one(schema.avatarImages, {
    fields: [schema.organisations.avatarImageId],
    references: [schema.avatarImages.id],
  }),
  owner: one(schema.users, { fields: [schema.organisations.ownerUserId], references: [schema.users.id] }),
  organisationGlobalSettings: one(schema.organisationGlobalSettings, {
    fields: [schema.organisations.organisationGlobalSettingsId],
    references: [schema.organisationGlobalSettings.id],
  }),
  organisationAuthenticationPortal: one(schema.organisationAuthenticationPortals, {
    fields: [schema.organisations.organisationAuthenticationPortalId],
    references: [schema.organisationAuthenticationPortals.id],
  }),
}));

export const organisationMembersRelations = relations(schema.organisationMembers, ({ many, one }) => ({
  user: one(schema.users, { fields: [schema.organisationMembers.userId], references: [schema.users.id] }),
  organisation: one(schema.organisations, {
    fields: [schema.organisationMembers.organisationId],
    references: [schema.organisations.id],
  }),
  organisationGroupMembers: many(schema.organisationGroupMembers),
}));

export const organisationMemberInvitesRelations = relations(schema.organisationMemberInvites, ({ one }) => ({
  organisation: one(schema.organisations, {
    fields: [schema.organisationMemberInvites.organisationId],
    references: [schema.organisations.id],
  }),
}));

export const organisationGroupsRelations = relations(schema.organisationGroups, ({ many, one }) => ({
  organisation: one(schema.organisations, {
    fields: [schema.organisationGroups.organisationId],
    references: [schema.organisations.id],
  }),
  organisationGroupMembers: many(schema.organisationGroupMembers),
  teamGroups: many(schema.teamGroups),
}));

export const organisationGroupMembersRelations = relations(schema.organisationGroupMembers, ({ one }) => ({
  group: one(schema.organisationGroups, {
    fields: [schema.organisationGroupMembers.groupId],
    references: [schema.organisationGroups.id],
  }),
  organisationMember: one(schema.organisationMembers, {
    fields: [schema.organisationGroupMembers.organisationMemberId],
    references: [schema.organisationMembers.id],
  }),
}));

export const teamGroupsRelations = relations(schema.teamGroups, ({ one }) => ({
  organisationGroup: one(schema.organisationGroups, {
    fields: [schema.teamGroups.organisationGroupId],
    references: [schema.organisationGroups.id],
  }),
  team: one(schema.teams, { fields: [schema.teamGroups.teamId], references: [schema.teams.id] }),
}));

export const organisationGlobalSettingsRelations = relations(schema.organisationGlobalSettings, ({ one }) => ({
  organisation: one(schema.organisations),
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
  teamGroups: many(schema.teamGroups),
  organisation: one(schema.organisations, {
    fields: [schema.teams.organisationId],
    references: [schema.organisations.id],
  }),
  teamGlobalSettings: one(schema.teamGlobalSettings, {
    fields: [schema.teams.teamGlobalSettingsId],
    references: [schema.teamGlobalSettings.id],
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

export const backgroundJobsRelations = relations(schema.backgroundJobs, ({ many }) => ({
  tasks: many(schema.backgroundJobTasks),
}));

export const backgroundJobTasksRelations = relations(schema.backgroundJobTasks, ({ one }) => ({
  backgroundJob: one(schema.backgroundJobs, {
    fields: [schema.backgroundJobTasks.jobId],
    references: [schema.backgroundJobs.id],
  }),
}));

export const avatarImagesRelations = relations(schema.avatarImages, ({ many }) => ({
  team: many(schema.teams),
  user: many(schema.users),
  organisation: many(schema.organisations),
}));

export const organisationAuthenticationPortalsRelations = relations(
  schema.organisationAuthenticationPortals,
  ({ one }) => ({
    organisation: one(schema.organisations),
  }),
);

export const adminRulesRelations = relations(schema.adminRules, ({ many }) => ({
  matches: many(schema.adminRuleMatches),
  adminTags: many(schema.adminTags),
}));

export const adminRuleMatchesRelations = relations(schema.adminRuleMatches, ({ one }) => ({
  rule: one(schema.adminRules, { fields: [schema.adminRuleMatches.ruleId], references: [schema.adminRules.id] }),
  actorUser: one(schema.users, { fields: [schema.adminRuleMatches.actorUserId], references: [schema.users.id] }),
}));

export const adminTagsRelations = relations(schema.adminTags, ({ one }) => ({
  user: one(schema.users, {
    fields: [schema.adminTags.userId],
    references: [schema.users.id],
    relationName: 'AdminTagSubject',
  }),
  organisation: one(schema.organisations, {
    fields: [schema.adminTags.organisationId],
    references: [schema.organisations.id],
  }),
  createdByUser: one(schema.users, {
    fields: [schema.adminTags.createdByUserId],
    references: [schema.users.id],
    relationName: 'AdminTagCreator',
  }),
  adminRule: one(schema.adminRules, { fields: [schema.adminTags.adminRuleId], references: [schema.adminRules.id] }),
}));
