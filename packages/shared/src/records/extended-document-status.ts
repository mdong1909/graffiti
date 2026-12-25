import { DocumentStatus } from "./enums.ts";

export const ExtendedDocumentStatus = {
  ...DocumentStatus,
  ALL: "ALL",
} as const;

export type ExtendedDocumentStatus =
  (typeof ExtendedDocumentStatus)[keyof typeof ExtendedDocumentStatus];
