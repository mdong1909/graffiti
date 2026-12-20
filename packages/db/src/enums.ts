export const IdentityProvider = {
  GRAFFITI: 'GRAFFITI',
  GOOGLE: 'GOOGLE',
  OIDC: 'OIDC',
} as const;

export type IdentityProvider = (typeof IdentityProvider)[keyof typeof IdentityProvider];

export const Role = {
  ADMIN: 'ADMIN',
  USER: 'USER',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const UserSecurityAuditLogType = {
  ACCOUNT_PROFILE_UPDATE: 'ACCOUNT_PROFILE_UPDATE',
  ACCOUNT_SSO_LINK: 'ACCOUNT_SSO_LINK',
  ACCOUNT_SSO_UNLINK: 'ACCOUNT_SSO_UNLINK',
  ORGANISATION_SSO_LINK: 'ORGANISATION_SSO_LINK',
  ORGANISATION_SSO_UNLINK: 'ORGANISATION_SSO_UNLINK',
  AUTH_2FA_DISABLE: 'AUTH_2FA_DISABLE',
  AUTH_2FA_ENABLE: 'AUTH_2FA_ENABLE',
  PASSKEY_CREATED: 'PASSKEY_CREATED',
  PASSKEY_DELETED: 'PASSKEY_DELETED',
  PASSKEY_UPDATED: 'PASSKEY_UPDATED',
  PASSWORD_RESET: 'PASSWORD_RESET',
  PASSWORD_UPDATE: 'PASSWORD_UPDATE',
  SESSION_REVOKED: 'SESSION_REVOKED',
  SIGN_OUT: 'SIGN_OUT',
  SIGN_IN: 'SIGN_IN',
  SIGN_IN_FAIL: 'SIGN_IN_FAIL',
  SIGN_IN_2FA_FAIL: 'SIGN_IN_2FA_FAIL',
  SIGN_IN_PASSKEY_FAIL: 'SIGN_IN_PASSKEY_FAIL',
} as const;

export type UserSecurityAuditLogType = (typeof UserSecurityAuditLogType)[keyof typeof UserSecurityAuditLogType];

export const WebhookTriggerEvents = {
  DOCUMENT_CREATED: 'DOCUMENT_CREATED',
  DOCUMENT_SENT: 'DOCUMENT_SENT',
  DOCUMENT_OPENED: 'DOCUMENT_OPENED',
  DOCUMENT_SIGNED: 'DOCUMENT_SIGNED',
  DOCUMENT_COMPLETED: 'DOCUMENT_COMPLETED',
  DOCUMENT_REJECTED: 'DOCUMENT_REJECTED',
  DOCUMENT_CANCELLED: 'DOCUMENT_CANCELLED',
  RECIPIENT_EXPIRED: 'RECIPIENT_EXPIRED',
  DOCUMENT_RECIPIENT_COMPLETED: 'DOCUMENT_RECIPIENT_COMPLETED',
  DOCUMENT_REMINDER_SENT: 'DOCUMENT_REMINDER_SENT',
  TEMPLATE_CREATED: 'TEMPLATE_CREATED',
  TEMPLATE_UPDATED: 'TEMPLATE_UPDATED',
  TEMPLATE_DELETED: 'TEMPLATE_DELETED',
  TEMPLATE_USED: 'TEMPLATE_USED',
} as const;

export type WebhookTriggerEvents = (typeof WebhookTriggerEvents)[keyof typeof WebhookTriggerEvents];

export const WebhookCallStatus = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
} as const;

export type WebhookCallStatus = (typeof WebhookCallStatus)[keyof typeof WebhookCallStatus];

export const DocumentStatus = {
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
} as const;

export type DocumentStatus = (typeof DocumentStatus)[keyof typeof DocumentStatus];

export const DocumentSource = {
  DOCUMENT: 'DOCUMENT',
  TEMPLATE: 'TEMPLATE',
  TEMPLATE_DIRECT_LINK: 'TEMPLATE_DIRECT_LINK',
} as const;

export type DocumentSource = (typeof DocumentSource)[keyof typeof DocumentSource];

export const DocumentVisibility = {
  EVERYONE: 'EVERYONE',
  MANAGER_AND_ABOVE: 'MANAGER_AND_ABOVE',
  ADMIN: 'ADMIN',
} as const;

export type DocumentVisibility = (typeof DocumentVisibility)[keyof typeof DocumentVisibility];

export const FolderType = {
  DOCUMENT: 'DOCUMENT',
  TEMPLATE: 'TEMPLATE',
} as const;

export type FolderType = (typeof FolderType)[keyof typeof FolderType];

export const EnvelopeType = {
  DOCUMENT: 'DOCUMENT',
  TEMPLATE: 'TEMPLATE',
} as const;

export type EnvelopeType = (typeof EnvelopeType)[keyof typeof EnvelopeType];

export const DocumentDataType = {
  S3_PATH: 'S3_PATH',
  BYTES: 'BYTES',
  BYTES_64: 'BYTES_64',
} as const;

export type DocumentDataType = (typeof DocumentDataType)[keyof typeof DocumentDataType];

export const DocumentSigningOrder = {
  PARALLEL: 'PARALLEL',
  SEQUENTIAL: 'SEQUENTIAL',
} as const;

export type DocumentSigningOrder = (typeof DocumentSigningOrder)[keyof typeof DocumentSigningOrder];

export const DocumentDistributionMethod = {
  EMAIL: 'EMAIL',
  NONE: 'NONE',
} as const;

export type DocumentDistributionMethod = (typeof DocumentDistributionMethod)[keyof typeof DocumentDistributionMethod];

export const ReadStatus = {
  NOT_OPENED: 'NOT_OPENED',
  OPENED: 'OPENED',
} as const;

export type ReadStatus = (typeof ReadStatus)[keyof typeof ReadStatus];

export const SendStatus = {
  NOT_SENT: 'NOT_SENT',
  SENT: 'SENT',
} as const;

export type SendStatus = (typeof SendStatus)[keyof typeof SendStatus];

export const SigningStatus = {
  NOT_SIGNED: 'NOT_SIGNED',
  SIGNED: 'SIGNED',
  REJECTED: 'REJECTED',
} as const;

export type SigningStatus = (typeof SigningStatus)[keyof typeof SigningStatus];

export const RecipientRole = {
  CC: 'CC',
  SIGNER: 'SIGNER',
  VIEWER: 'VIEWER',
  APPROVER: 'APPROVER',
  ASSISTANT: 'ASSISTANT',
} as const;

export type RecipientRole = (typeof RecipientRole)[keyof typeof RecipientRole];

export const FieldType = {
  SIGNATURE: 'SIGNATURE',
  FREE_SIGNATURE: 'FREE_SIGNATURE',
  INITIALS: 'INITIALS',
  NAME: 'NAME',
  EMAIL: 'EMAIL',
  DATE: 'DATE',
  TEXT: 'TEXT',
  NUMBER: 'NUMBER',
  RADIO: 'RADIO',
  CHECKBOX: 'CHECKBOX',
  DROPDOWN: 'DROPDOWN',
} as const;

export type FieldType = (typeof FieldType)[keyof typeof FieldType];

export const OrganisationType = {
  PERSONAL: 'PERSONAL',
  ORGANISATION: 'ORGANISATION',
} as const;

export type OrganisationType = (typeof OrganisationType)[keyof typeof OrganisationType];

export const OrganisationGroupType = {
  INTERNAL_ORGANISATION: 'INTERNAL_ORGANISATION',
  INTERNAL_TEAM: 'INTERNAL_TEAM',
  CUSTOM: 'CUSTOM',
} as const;

export type OrganisationGroupType = (typeof OrganisationGroupType)[keyof typeof OrganisationGroupType];

export const OrganisationMemberRole = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  MEMBER: 'MEMBER',
} as const;

export type OrganisationMemberRole = (typeof OrganisationMemberRole)[keyof typeof OrganisationMemberRole];

export const TeamMemberRole = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  MEMBER: 'MEMBER',
} as const;

export type TeamMemberRole = (typeof TeamMemberRole)[keyof typeof TeamMemberRole];

export const OrganisationMemberInviteStatus = {
  ACCEPTED: 'ACCEPTED',
  PENDING: 'PENDING',
  DECLINED: 'DECLINED',
} as const;

export type OrganisationMemberInviteStatus =
  (typeof OrganisationMemberInviteStatus)[keyof typeof OrganisationMemberInviteStatus];

export const TemplateType = {
  PUBLIC: 'PUBLIC',
  PRIVATE: 'PRIVATE',
  ORGANISATION: 'ORGANISATION',
} as const;

export type TemplateType = (typeof TemplateType)[keyof typeof TemplateType];

export const BackgroundJobStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;

export type BackgroundJobStatus = (typeof BackgroundJobStatus)[keyof typeof BackgroundJobStatus];

export const BackgroundJobTaskStatus = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;

export type BackgroundJobTaskStatus = (typeof BackgroundJobTaskStatus)[keyof typeof BackgroundJobTaskStatus];

export const AdminRuleMode = {
  ENFORCE: 'ENFORCE',
  MONITOR: 'MONITOR',
  DISABLED: 'DISABLED',
} as const;

export type AdminRuleMode = (typeof AdminRuleMode)[keyof typeof AdminRuleMode];
