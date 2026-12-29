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
} as const;

export type RecipientRole = (typeof RecipientRole)[keyof typeof RecipientRole];

export const IdentityConfirmationPurpose = {
  SIGN: "SIGN",
  ADD_PASSKEY: "ADD_PASSKEY",
  SIGN_IN: "SIGN_IN",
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
  INITIALS: "INITIALS",
  NAME: "NAME",
  EMAIL: "EMAIL",
  DATE: "DATE",
  TEXT: "TEXT",
  CHECKBOX: "CHECKBOX",
} as const;

export type FieldType = (typeof FieldType)[keyof typeof FieldType];

export const EstateMemberRole = {
  AGENT: "AGENT",
  COUNCIL: "COUNCIL",
  /** Someone who works for a vendor. They see only what is shared with it. */
  CONTRACTOR: "CONTRACTOR",
} as const;

export type EstateMemberRole = (typeof EstateMemberRole)[keyof typeof EstateMemberRole];

export const EstateMemberInviteStatus = {
  ACCEPTED: "ACCEPTED",
  PENDING: "PENDING",
  DECLINED: "DECLINED",
} as const;

export type EstateMemberInviteStatus =
  (typeof EstateMemberInviteStatus)[keyof typeof EstateMemberInviteStatus];

/** A vendor the app came up with stays SUGGESTED until an agent approves it. */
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

export const IssueStatus = {
  TODO: "TODO",
  DOING: "DOING",
  DONE: "DONE",
} as const;

export type IssueStatus = (typeof IssueStatus)[keyof typeof IssueStatus];

/** Whether a file is in a category, a person took it out, or the AI isn't sure and a person has to say. */
export const FileCategoryStatus = {
  APPLIED: "APPLIED",
  REMOVED: "REMOVED",
  UNSURE: "UNSURE",
} as const;

export type FileCategoryStatus = (typeof FileCategoryStatus)[keyof typeof FileCategoryStatus];

/** Who set a value on a file. */
export const FiledValueSetBy = {
  AI: "AI",
  PERSON: "PERSON",
} as const;

export type FiledValueSetBy = (typeof FiledValueSetBy)[keyof typeof FiledValueSetBy];
