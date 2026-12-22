import { DocumentStatus } from "./enums.ts";

export const ExtendedDocumentStatus = {
  ...DocumentStatus,
  INBOX: "INBOX",
  ALL: "ALL",
  EXPIRED: "EXPIRED",
} as const;

export type ExtendedDocumentStatus =
  (typeof ExtendedDocumentStatus)[keyof typeof ExtendedDocumentStatus];
