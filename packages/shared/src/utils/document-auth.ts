import type { Envelope, Recipient } from "../records/rows.ts";
import type {
  TDocumentAccessAuthTypes,
  TDocumentAuthOptions,
  TRecipientAuthOptions,
} from "../types/document-auth.ts";
import { ZDocumentAuthOptionsSchema, ZRecipientAuthOptionsSchema } from "../types/document-auth.ts";

type ExtractDocumentAuthMethodsOptions = {
  documentAuth: Envelope["authOptions"];
  recipientAuth?: Recipient["authOptions"];
};

/**
 * Parses and extracts the document and recipient authentication values.
 *
 * Will combine the recipient and document auth values to derive the final
 * auth values for a recipient if possible.
 */
export const extractDocumentAuthMethods = ({
  documentAuth,
  recipientAuth,
}: ExtractDocumentAuthMethodsOptions) => {
  const documentAuthOption = ZDocumentAuthOptionsSchema.parse(documentAuth);
  const recipientAuthOption = ZRecipientAuthOptionsSchema.parse(recipientAuth);

  const derivedRecipientAccessAuth: Array<TDocumentAccessAuthTypes> =
    recipientAuthOption.accessAuth.length > 0
      ? recipientAuthOption.accessAuth
      : documentAuthOption.globalAccessAuth;

  const recipientAccessAuthRequired = derivedRecipientAccessAuth.length > 0;

  return {
    isCodeRequired: derivedRecipientAccessAuth.includes("TWO_FACTOR_AUTH"),
    derivedRecipientAccessAuth,
    recipientAccessAuthRequired,
    documentAuthOption,
    recipientAuthOption,
  };
};

/**
 * Create document auth options in a type safe way.
 */
export const createDocumentAuthOptions = (options: TDocumentAuthOptions): TDocumentAuthOptions => {
  return {
    globalAccessAuth: options?.globalAccessAuth ?? [],
  };
};

/**
 * Create recipient auth options in a type safe way.
 */
export const createRecipientAuthOptions = (
  options: TRecipientAuthOptions,
): TRecipientAuthOptions => {
  return {
    accessAuth: options?.accessAuth ?? [],
  };
};
