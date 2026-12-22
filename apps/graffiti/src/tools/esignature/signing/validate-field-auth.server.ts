import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Envelope, Field, Recipient } from "@graffiti/shared/records/rows.ts";
import type { TRecipientActionAuth } from "@graffiti/shared/types/document-auth.ts";

import { isRecipientAuthorized } from "./is-recipient-authorized.server";

export type ValidateFieldAuthOptions = {
  documentAuthOptions: Envelope["authOptions"];
  recipient: Pick<Recipient, "id" | "authOptions" | "email" | "envelopeId">;
  field: Field;
  userId?: number;
  authOptions?: TRecipientActionAuth;
};

/**
 * Throws an error if the reauth for a field is invalid.
 *
 * Returns the derived recipient action authentication if valid.
 */
export const validateFieldAuth = async ({
  documentAuthOptions,
  recipient,
  field,
  userId,
  authOptions,
}: ValidateFieldAuthOptions) => {
  // Override all non-signature fields to not require any auth.
  if (field.type !== FieldType.SIGNATURE) {
    return undefined;
  }

  const isValid = await isRecipientAuthorized({
    type: "ACTION",
    documentAuthOptions,
    recipient,
    userId,
    authOptions,
  });

  if (!isValid) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Invalid authentication values",
    });
  }

  return authOptions?.type;
};
