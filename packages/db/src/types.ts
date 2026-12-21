import type * as schema from './schema';

export * from './enums';

export type User = typeof schema.users.$inferSelect;
export type TeamProfile = typeof schema.teamProfiles.$inferSelect;
export type UserSecurityAuditLog = typeof schema.userSecurityAuditLogs.$inferSelect;
export type Passkey = typeof schema.passkeys.$inferSelect;
export type Webhook = typeof schema.webhooks.$inferSelect;
export type WebhookCall = typeof schema.webhookCalls.$inferSelect;
export type SubscriptionClaim = typeof schema.subscriptionClaims.$inferSelect;
export type TeamClaim = typeof schema.teamClaims.$inferSelect;
export type TeamMonthlyStat = typeof schema.teamMonthlyStats.$inferSelect;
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
export type TeamMember = typeof schema.teamMembers.$inferSelect;
export type TeamMemberInvite = typeof schema.teamMemberInvites.$inferSelect;
export type TeamGlobalSettings = typeof schema.teamGlobalSettings.$inferSelect;
export type Team = typeof schema.teams.$inferSelect;
export type TeamEmail = typeof schema.teamEmails.$inferSelect;
export type TeamEmailVerification = typeof schema.teamEmailVerifications.$inferSelect;
export type SiteSettings = typeof schema.siteSettings.$inferSelect;
export type AvatarImage = typeof schema.avatarImages.$inferSelect;
export type TeamAuthenticationPortal = typeof schema.teamAuthenticationPortals.$inferSelect;
export type RateLimit = typeof schema.rateLimits.$inferSelect;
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
