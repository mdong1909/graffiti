export const UserSecurityAuditLogType = {
  ACCOUNT_PROFILE_UPDATE: "ACCOUNT_PROFILE_UPDATE",
  ACCOUNT_SSO_LINK: "ACCOUNT_SSO_LINK",
  ACCOUNT_SSO_UNLINK: "ACCOUNT_SSO_UNLINK",
  TEAM_SSO_LINK: "TEAM_SSO_LINK",
  TEAM_SSO_UNLINK: "TEAM_SSO_UNLINK",
  AUTH_2FA_DISABLE: "AUTH_2FA_DISABLE",
  AUTH_2FA_ENABLE: "AUTH_2FA_ENABLE",
  PASSKEY_CREATED: "PASSKEY_CREATED",
  PASSKEY_DELETED: "PASSKEY_DELETED",
  PASSKEY_UPDATED: "PASSKEY_UPDATED",
  PASSWORD_RESET: "PASSWORD_RESET",
  PASSWORD_UPDATE: "PASSWORD_UPDATE",
  SESSION_REVOKED: "SESSION_REVOKED",
  SIGN_OUT: "SIGN_OUT",
  SIGN_IN: "SIGN_IN",
  SIGN_IN_FAIL: "SIGN_IN_FAIL",
  SIGN_IN_2FA_FAIL: "SIGN_IN_2FA_FAIL",
  SIGN_IN_PASSKEY_FAIL: "SIGN_IN_PASSKEY_FAIL",
} as const;

export type UserSecurityAuditLogType =
  (typeof UserSecurityAuditLogType)[keyof typeof UserSecurityAuditLogType];

export const WebhookCallStatus = {
  SUCCESS: "SUCCESS",
  FAILED: "FAILED",
} as const;

export type WebhookCallStatus = (typeof WebhookCallStatus)[keyof typeof WebhookCallStatus];

export const DocumentStatus = {
  DRAFT: "DRAFT",
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
} as const;

export type DocumentStatus = (typeof DocumentStatus)[keyof typeof DocumentStatus];

export const DocumentSource = {
  DOCUMENT: "DOCUMENT",
  TEMPLATE: "TEMPLATE",
  TEMPLATE_DIRECT_LINK: "TEMPLATE_DIRECT_LINK",
} as const;

export type DocumentSource = (typeof DocumentSource)[keyof typeof DocumentSource];

export const DocumentVisibility = {
  EVERYONE: "EVERYONE",
  MANAGER_AND_ABOVE: "MANAGER_AND_ABOVE",
  ADMIN: "ADMIN",
} as const;

export type DocumentVisibility = (typeof DocumentVisibility)[keyof typeof DocumentVisibility];

export const FolderType = {
  DOCUMENT: "DOCUMENT",
  TEMPLATE: "TEMPLATE",
} as const;

export type FolderType = (typeof FolderType)[keyof typeof FolderType];

export const EnvelopeType = {
  DOCUMENT: "DOCUMENT",
  TEMPLATE: "TEMPLATE",
} as const;

export type EnvelopeType = (typeof EnvelopeType)[keyof typeof EnvelopeType];

export const DocumentSigningOrder = {
  PARALLEL: "PARALLEL",
  SEQUENTIAL: "SEQUENTIAL",
} as const;

export type DocumentSigningOrder = (typeof DocumentSigningOrder)[keyof typeof DocumentSigningOrder];

export const DocumentDistributionMethod = {
  EMAIL: "EMAIL",
  NONE: "NONE",
} as const;

export type DocumentDistributionMethod =
  (typeof DocumentDistributionMethod)[keyof typeof DocumentDistributionMethod];

export const ReadStatus = {
  NOT_OPENED: "NOT_OPENED",
  OPENED: "OPENED",
} as const;

export type ReadStatus = (typeof ReadStatus)[keyof typeof ReadStatus];

export const SendStatus = {
  NOT_SENT: "NOT_SENT",
  SENT: "SENT",
} as const;

export type SendStatus = (typeof SendStatus)[keyof typeof SendStatus];

export const SigningStatus = {
  NOT_SIGNED: "NOT_SIGNED",
  SIGNED: "SIGNED",
  REJECTED: "REJECTED",
} as const;

export type SigningStatus = (typeof SigningStatus)[keyof typeof SigningStatus];

export const RecipientRole = {
  CC: "CC",
  SIGNER: "SIGNER",
  VIEWER: "VIEWER",
  APPROVER: "APPROVER",
  ASSISTANT: "ASSISTANT",
} as const;

export type RecipientRole = (typeof RecipientRole)[keyof typeof RecipientRole];

export const FieldType = {
  SIGNATURE: "SIGNATURE",
  FREE_SIGNATURE: "FREE_SIGNATURE",
  INITIALS: "INITIALS",
  NAME: "NAME",
  EMAIL: "EMAIL",
  DATE: "DATE",
  TEXT: "TEXT",
  NUMBER: "NUMBER",
  RADIO: "RADIO",
  CHECKBOX: "CHECKBOX",
  DROPDOWN: "DROPDOWN",
} as const;

export type FieldType = (typeof FieldType)[keyof typeof FieldType];

export const TeamType = {
  PERSONAL: "PERSONAL",
  TEAM: "TEAM",
} as const;

export type TeamType = (typeof TeamType)[keyof typeof TeamType];

export const TeamMemberRole = {
  ADMIN: "ADMIN",
  MANAGER: "MANAGER",
  MEMBER: "MEMBER",
} as const;

export type TeamMemberRole = (typeof TeamMemberRole)[keyof typeof TeamMemberRole];

export const TeamMemberInviteStatus = {
  ACCEPTED: "ACCEPTED",
  PENDING: "PENDING",
  DECLINED: "DECLINED",
} as const;

export type TeamMemberInviteStatus =
  (typeof TeamMemberInviteStatus)[keyof typeof TeamMemberInviteStatus];

export const TemplateType = {
  PUBLIC: "PUBLIC",
  PRIVATE: "PRIVATE",
} as const;

export type TemplateType = (typeof TemplateType)[keyof typeof TemplateType];
