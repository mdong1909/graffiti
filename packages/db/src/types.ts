import type * as schema from './schema';

export * from './enums';

export type User = typeof schema.users.$inferSelect;
export type TeamProfile = typeof schema.teamProfiles.$inferSelect;
export type UserSecurityAuditLog = typeof schema.userSecurityAuditLogs.$inferSelect;
export type PasswordResetToken = typeof schema.passwordResetTokens.$inferSelect;
export type Passkey = typeof schema.passkeys.$inferSelect;
export type AnonymousVerificationToken = typeof schema.anonymousVerificationTokens.$inferSelect;
export type VerificationToken = typeof schema.verificationTokens.$inferSelect;
export type Webhook = typeof schema.webhooks.$inferSelect;
export type WebhookCall = typeof schema.webhookCalls.$inferSelect;
export type SubscriptionClaim = typeof schema.subscriptionClaims.$inferSelect;
export type OrganisationClaim = typeof schema.organisationClaims.$inferSelect;
export type OrganisationMonthlyStat = typeof schema.organisationMonthlyStats.$inferSelect;
export type Account = typeof schema.accounts.$inferSelect;
export type Session = typeof schema.sessions.$inferSelect;
export type Folder = typeof schema.folders.$inferSelect;
export type Envelope = typeof schema.envelopes.$inferSelect;
export type EnvelopeItem = typeof schema.envelopeItems.$inferSelect;
export type DocumentAuditLog = typeof schema.documentAuditLogs.$inferSelect;
export type DocumentData = typeof schema.documentDatas.$inferSelect;
export type DocumentMeta = typeof schema.documentMetas.$inferSelect;
export type EnvelopeAttachment = typeof schema.envelopeAttachments.$inferSelect;
export type Recipient = typeof schema.recipients.$inferSelect;
export type Field = typeof schema.fields.$inferSelect;
export type EnvelopeContent = typeof schema.envelopeContents.$inferSelect;
export type DataContent = typeof schema.dataContents.$inferSelect;
export type Signature = typeof schema.signatures.$inferSelect;
export type CscCredential = typeof schema.cscCredentials.$inferSelect;
export type CscSession = typeof schema.cscSessions.$inferSelect;
export type DocumentShareLink = typeof schema.documentShareLinks.$inferSelect;
export type Organisation = typeof schema.organisations.$inferSelect;
export type OrganisationMember = typeof schema.organisationMembers.$inferSelect;
export type OrganisationMemberInvite = typeof schema.organisationMemberInvites.$inferSelect;
export type OrganisationGroup = typeof schema.organisationGroups.$inferSelect;
export type OrganisationGroupMember = typeof schema.organisationGroupMembers.$inferSelect;
export type TeamGroup = typeof schema.teamGroups.$inferSelect;
export type OrganisationGlobalSettings = typeof schema.organisationGlobalSettings.$inferSelect;
export type TeamGlobalSettings = typeof schema.teamGlobalSettings.$inferSelect;
export type Team = typeof schema.teams.$inferSelect;
export type TeamEmail = typeof schema.teamEmails.$inferSelect;
export type TeamEmailVerification = typeof schema.teamEmailVerifications.$inferSelect;
export type SiteSettings = typeof schema.siteSettings.$inferSelect;
export type BackgroundJob = typeof schema.backgroundJobs.$inferSelect;
export type BackgroundJobTask = typeof schema.backgroundJobTasks.$inferSelect;
export type AvatarImage = typeof schema.avatarImages.$inferSelect;
export type OrganisationAuthenticationPortal = typeof schema.organisationAuthenticationPortals.$inferSelect;
export type Counter = typeof schema.counters.$inferSelect;
export type RateLimit = typeof schema.rateLimits.$inferSelect;
export type AdminRule = typeof schema.adminRules.$inferSelect;
export type AdminRuleMatch = typeof schema.adminRuleMatches.$inferSelect;
export type AdminTag = typeof schema.adminTags.$inferSelect;

export type EnvelopeWithRecipients = Envelope & {
  recipients: Array<Recipient>;
};

export type EnvelopeWithRecipient = Envelope & {
  recipients: Array<Recipient>;
  documentData: DocumentData;
};

export type FieldWithSignature = Field & {
  signature?: Signature | null;
};

export type RecipientWithFields = Recipient & {
  fields: Array<Field>;
};
