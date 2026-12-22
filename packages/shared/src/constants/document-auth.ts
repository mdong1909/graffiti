import type { TDocumentAuth } from "../types/document-auth.ts";
import { DocumentAuth } from "../types/document-auth.ts";

type DocumentAuthTypeData = {
  key: TDocumentAuth;
  value: string;
};

export const DOCUMENT_AUTH_TYPES: Record<string, DocumentAuthTypeData> = {
  [DocumentAuth.ACCOUNT]: {
    key: DocumentAuth.ACCOUNT,
    value: "Require account",
  },
  [DocumentAuth.PASSKEY]: {
    key: DocumentAuth.PASSKEY,
    value: "Require passkey",
  },
  [DocumentAuth.TWO_FACTOR_AUTH]: {
    key: DocumentAuth.TWO_FACTOR_AUTH,
    value: "Require 2FA",
  },
  [DocumentAuth.EXTERNAL_TWO_FACTOR_AUTH]: {
    key: DocumentAuth.EXTERNAL_TWO_FACTOR_AUTH,
    value: "Require external 2FA",
  },
  [DocumentAuth.PASSWORD]: {
    key: DocumentAuth.PASSWORD,
    value: "Require password",
  },
  [DocumentAuth.EXPLICIT_NONE]: {
    key: DocumentAuth.EXPLICIT_NONE,
    value: "None (Overrides global settings)",
  },
} satisfies Record<TDocumentAuth, DocumentAuthTypeData>;
