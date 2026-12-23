export const UserSecurityAuditLogType = {
  ACCOUNT_PROFILE_UPDATE: "ACCOUNT_PROFILE_UPDATE",
  ACCOUNT_SSO_LINK: "ACCOUNT_SSO_LINK",
  ACCOUNT_SSO_UNLINK: "ACCOUNT_SSO_UNLINK",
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
} as const;

export type RecipientRole = (typeof RecipientRole)[keyof typeof RecipientRole];

export const IdentityConfirmationPurpose = {
  SIGN: "SIGN",
  ADD_PASSKEY: "ADD_PASSKEY",
} as const;

export type IdentityConfirmationPurpose =
  (typeof IdentityConfirmationPurpose)[keyof typeof IdentityConfirmationPurpose];

export const IdentityConfirmationMethod = {
  PASSWORD: "PASSWORD",
  PASSKEY: "PASSKEY",
  EMAIL_CODE: "EMAIL_CODE",
} as const;

export type IdentityConfirmationMethod =
  (typeof IdentityConfirmationMethod)[keyof typeof IdentityConfirmationMethod];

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

export const TeamMemberRole = {
  ADMIN: "ADMIN",
  AGENT: "AGENT",
  COUNCIL: "COUNCIL",
} as const;

export type TeamMemberRole = (typeof TeamMemberRole)[keyof typeof TeamMemberRole];

export const TeamMemberInviteStatus = {
  ACCEPTED: "ACCEPTED",
  PENDING: "PENDING",
  DECLINED: "DECLINED",
} as const;

export type TeamMemberInviteStatus =
  (typeof TeamMemberInviteStatus)[keyof typeof TeamMemberInviteStatus];

/** An area of work or vendor the app came up with stays SUGGESTED until an agent approves it. */
export const SuggestionStatus = {
  SUGGESTED: "SUGGESTED",
  APPROVED: "APPROVED",
} as const;

export type SuggestionStatus = (typeof SuggestionStatus)[keyof typeof SuggestionStatus];

/** What a stored version of a file is: what someone uploaded, or what sealing made of it. */
export const FileVersionKind = {
  UPLOADED: "UPLOADED",
  SIGNED: "SIGNED",
} as const;

export type FileVersionKind = (typeof FileVersionKind)[keyof typeof FileVersionKind];

/** Who set a value on a file. */
export const FiledValueSetBy = {
  AI: "AI",
  PERSON: "PERSON",
} as const;

export type FiledValueSetBy = (typeof FiledValueSetBy)[keyof typeof FiledValueSetBy];

export const TemplateType = {
  PUBLIC: "PUBLIC",
  PRIVATE: "PRIVATE",
} as const;

export type TemplateType = (typeof TemplateType)[keyof typeof TemplateType];
