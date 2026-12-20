import { createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';

import { ZEnvelopeExpirationPeriod as ZEnvelopeExpirationPeriodSchema } from '@graffiti/lib/constants/envelope-expiration';
import { ZEnvelopeReminderSettings as ZEnvelopeReminderSettingsSchema } from '@graffiti/lib/constants/envelope-reminder';
import {
  ZAdminRuleActionRunsSchema,
  ZAdminRuleContextSchema,
  ZAdminRuleDefinitionSchema,
  ZAdminRuleTriggerSchema,
} from '@graffiti/lib/types/admin-rules';
import { ZAdminTagTypeSchema } from '@graffiti/lib/types/admin-tags';
import { ZCscSessionItemsSchema } from '@graffiti/lib/types/csc-session';
import { ZCssVarsSchema } from '@graffiti/lib/types/css-vars';
import { ZDataContentMetaSchema } from '@graffiti/lib/types/data-content-meta';
import { ZDefaultRecipientsSchema } from '@graffiti/lib/types/default-recipients';
import { ZDocumentAuthOptionsSchema, ZRecipientAuthOptionsSchema } from '@graffiti/lib/types/document-auth';
import { ZDocumentEmailSettingsSchema } from '@graffiti/lib/types/document-email';
import { ZDocumentFormValuesSchema } from '@graffiti/lib/types/document-form-values';
import { ZEnvelopeAttachmentTypeSchema } from '@graffiti/lib/types/envelope-attachment';
import { ZEnvelopeContentMetaSchema } from '@graffiti/lib/types/envelope-content-meta';
import { ZFieldMetaNotOptionalSchema } from '@graffiti/lib/types/field-meta';
import { ZSignatureLevelSchema } from '@graffiti/lib/types/signature-level';
import { ZClaimFlagsSchema, ZRateLimitArraySchema } from '@graffiti/lib/types/subscription';

import * as enums from './enums';
import * as schema from './schema';

export const IdentityProviderSchema = z.nativeEnum(enums.IdentityProvider);
export const RoleSchema = z.nativeEnum(enums.Role);
export const UserSecurityAuditLogTypeSchema = z.nativeEnum(enums.UserSecurityAuditLogType);
export const WebhookTriggerEventsSchema = z.nativeEnum(enums.WebhookTriggerEvents);
export const WebhookCallStatusSchema = z.nativeEnum(enums.WebhookCallStatus);
export const DocumentStatusSchema = z.nativeEnum(enums.DocumentStatus);
export const DocumentSourceSchema = z.nativeEnum(enums.DocumentSource);
export const DocumentVisibilitySchema = z.nativeEnum(enums.DocumentVisibility);
export const FolderTypeSchema = z.nativeEnum(enums.FolderType);
export const EnvelopeTypeSchema = z.nativeEnum(enums.EnvelopeType);
export const DocumentDataTypeSchema = z.nativeEnum(enums.DocumentDataType);
export const DocumentSigningOrderSchema = z.nativeEnum(enums.DocumentSigningOrder);
export const DocumentDistributionMethodSchema = z.nativeEnum(enums.DocumentDistributionMethod);
export const ReadStatusSchema = z.nativeEnum(enums.ReadStatus);
export const SendStatusSchema = z.nativeEnum(enums.SendStatus);
export const SigningStatusSchema = z.nativeEnum(enums.SigningStatus);
export const RecipientRoleSchema = z.nativeEnum(enums.RecipientRole);
export const FieldTypeSchema = z.nativeEnum(enums.FieldType);
export const OrganisationTypeSchema = z.nativeEnum(enums.OrganisationType);
export const OrganisationGroupTypeSchema = z.nativeEnum(enums.OrganisationGroupType);
export const OrganisationMemberRoleSchema = z.nativeEnum(enums.OrganisationMemberRole);
export const TeamMemberRoleSchema = z.nativeEnum(enums.TeamMemberRole);
export const OrganisationMemberInviteStatusSchema = z.nativeEnum(enums.OrganisationMemberInviteStatus);
export const TemplateTypeSchema = z.nativeEnum(enums.TemplateType);
export const BackgroundJobStatusSchema = z.nativeEnum(enums.BackgroundJobStatus);
export const BackgroundJobTaskStatusSchema = z.nativeEnum(enums.BackgroundJobTaskStatus);
export const AdminRuleModeSchema = z.nativeEnum(enums.AdminRuleMode);

export const UserSchema = createSelectSchema(schema.users);

export const TeamProfileSchema = createSelectSchema(schema.teamProfiles);

export const UserSecurityAuditLogSchema = createSelectSchema(schema.userSecurityAuditLogs);

export const PasswordResetTokenSchema = createSelectSchema(schema.passwordResetTokens);

export const PasskeySchema = createSelectSchema(schema.passkeys, {
  credentialId: z.instanceof(Uint8Array),
  credentialPublicKey: z.instanceof(Uint8Array),
});

export const AnonymousVerificationTokenSchema = createSelectSchema(schema.anonymousVerificationTokens);

export const VerificationTokenSchema = createSelectSchema(schema.verificationTokens);

export const WebhookSchema = createSelectSchema(schema.webhooks);

export const WebhookCallSchema = createSelectSchema(schema.webhookCalls);

export const SubscriptionClaimSchema = createSelectSchema(schema.subscriptionClaims, {
  flags: ZClaimFlagsSchema,
  documentRateLimits: ZRateLimitArraySchema,
  emailRateLimits: ZRateLimitArraySchema,
  apiRateLimits: ZRateLimitArraySchema,
});

export const OrganisationClaimSchema = createSelectSchema(schema.organisationClaims, {
  flags: ZClaimFlagsSchema,
  documentRateLimits: ZRateLimitArraySchema,
  emailRateLimits: ZRateLimitArraySchema,
  apiRateLimits: ZRateLimitArraySchema,
});

export const OrganisationMonthlyStatSchema = createSelectSchema(schema.organisationMonthlyStats);

export const AccountSchema = createSelectSchema(schema.accounts);

export const SessionSchema = createSelectSchema(schema.sessions);

export const FolderSchema = createSelectSchema(schema.folders);

export const EnvelopeSchema = createSelectSchema(schema.envelopes, {
  signatureLevel: ZSignatureLevelSchema,
  authOptions: ZDocumentAuthOptionsSchema.nullable(),
  formValues: ZDocumentFormValuesSchema.nullable(),
});

export const EnvelopeItemSchema = createSelectSchema(schema.envelopeItems);

export const DocumentAuditLogSchema = createSelectSchema(schema.documentAuditLogs);

export const DocumentDataSchema = createSelectSchema(schema.documentDatas);

export const DocumentMetaSchema = createSelectSchema(schema.documentMetas, {
  emailSettings: ZDocumentEmailSettingsSchema.nullable(),
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriodSchema.nullable(),
  reminderSettings: ZEnvelopeReminderSettingsSchema.nullable(),
});

export const EnvelopeAttachmentSchema = createSelectSchema(schema.envelopeAttachments, {
  type: ZEnvelopeAttachmentTypeSchema,
});

export const RecipientSchema = createSelectSchema(schema.recipients, {
  authOptions: ZRecipientAuthOptionsSchema.nullable(),
});

export const FieldSchema = createSelectSchema(schema.fields, {
  fieldMeta: ZFieldMetaNotOptionalSchema.nullable(),
});

export const EnvelopeContentSchema = createSelectSchema(schema.envelopeContents, {
  contentMeta: ZEnvelopeContentMetaSchema,
});

export const DataContentSchema = createSelectSchema(schema.dataContents, {
  metadata: ZDataContentMetaSchema,
});

export const SignatureSchema = createSelectSchema(schema.signatures);

export const CscCredentialSchema = createSelectSchema(schema.cscCredentials);

export const CscSessionSchema = createSelectSchema(schema.cscSessions, {
  itemsJson: ZCscSessionItemsSchema,
});

export const DocumentShareLinkSchema = createSelectSchema(schema.documentShareLinks);

export const OrganisationSchema = createSelectSchema(schema.organisations);

export const OrganisationMemberSchema = createSelectSchema(schema.organisationMembers);

export const OrganisationMemberInviteSchema = createSelectSchema(schema.organisationMemberInvites);

export const OrganisationGroupSchema = createSelectSchema(schema.organisationGroups);

export const OrganisationGroupMemberSchema = createSelectSchema(schema.organisationGroupMembers);

export const TeamGroupSchema = createSelectSchema(schema.teamGroups);

export const OrganisationGlobalSettingsSchema = createSelectSchema(schema.organisationGlobalSettings, {
  defaultRecipients: ZDefaultRecipientsSchema.nullable(),
  emailDocumentSettings: ZDocumentEmailSettingsSchema,
  brandingColors: ZCssVarsSchema.nullable(),
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriodSchema.nullable(),
  reminderSettings: ZEnvelopeReminderSettingsSchema.nullable(),
});

export const TeamGlobalSettingsSchema = createSelectSchema(schema.teamGlobalSettings, {
  defaultRecipients: ZDefaultRecipientsSchema.nullable(),
  emailDocumentSettings: ZDocumentEmailSettingsSchema.nullable(),
  brandingColors: ZCssVarsSchema.nullable(),
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriodSchema.nullable(),
  reminderSettings: ZEnvelopeReminderSettingsSchema.nullable(),
});

export const TeamSchema = createSelectSchema(schema.teams);

export const TeamEmailSchema = createSelectSchema(schema.teamEmails);

export const TeamEmailVerificationSchema = createSelectSchema(schema.teamEmailVerifications);

export const SiteSettingsSchema = createSelectSchema(schema.siteSettings);

export const BackgroundJobSchema = createSelectSchema(schema.backgroundJobs);

export const BackgroundJobTaskSchema = createSelectSchema(schema.backgroundJobTasks);

export const AvatarImageSchema = createSelectSchema(schema.avatarImages);

export const OrganisationAuthenticationPortalSchema = createSelectSchema(schema.organisationAuthenticationPortals);

export const CounterSchema = createSelectSchema(schema.counters);

export const RateLimitSchema = createSelectSchema(schema.rateLimits);

export const AdminRuleSchema = createSelectSchema(schema.adminRules, {
  trigger: ZAdminRuleTriggerSchema,
  definition: ZAdminRuleDefinitionSchema,
});

export const AdminRuleMatchSchema = createSelectSchema(schema.adminRuleMatches, {
  trigger: ZAdminRuleTriggerSchema,
  eventSnapshot: ZAdminRuleContextSchema,
  actionsRun: ZAdminRuleActionRunsSchema,
});

export const AdminTagSchema = createSelectSchema(schema.adminTags, {
  type: ZAdminTagTypeSchema,
});
