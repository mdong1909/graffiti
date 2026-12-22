import { DocumentAccessAuth } from "../types/document-auth.ts";
import type { TDocumentAccessAuthTypes } from "../types/document-auth.ts";

type DocumentAuthTypeData = {
  key: TDocumentAccessAuthTypes;
  value: string;
};

export const DOCUMENT_AUTH_TYPES: Record<string, DocumentAuthTypeData> = {
  [DocumentAccessAuth.ACCOUNT]: {
    key: DocumentAccessAuth.ACCOUNT,
    value: "Require account",
  },
  [DocumentAccessAuth.TWO_FACTOR_AUTH]: {
    key: DocumentAccessAuth.TWO_FACTOR_AUTH,
    value: "Require 2FA",
  },
} satisfies Record<TDocumentAccessAuthTypes, DocumentAuthTypeData>;
