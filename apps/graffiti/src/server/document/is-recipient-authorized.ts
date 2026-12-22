import { validateTwoFactorTokenFromEmail } from "@graffiti/server/2fa/email/validate-2fa-token-from-email.ts";
import type { Envelope, Recipient } from "@graffiti/shared/records/rows.ts";
import type { TDocumentAuth, TDocumentAuthMethods } from "@graffiti/shared/types/document-auth.ts";
import { DocumentAuth } from "@graffiti/shared/types/document-auth.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { eq } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";
import { verifyTwoFactorAuthenticationToken } from "../2fa/verify-2fa-token";
import { verifyPassword } from "../2fa/verify-password";
import { isPasskeyStepUpValid } from "../auth/passkey-step-up";
import { External2FA } from "../external-2fa/external-2fa";

type IsRecipientAuthorizedOptions = {
  // !: Probably find a better name than 'ACCESS_2FA' if requirements change.
  type: "ACCESS" | "ACCESS_2FA" | "ACTION";
  documentAuthOptions: Envelope["authOptions"];
  recipient: Pick<Recipient, "id" | "authOptions" | "email" | "envelopeId">;

  /**
   * The ID of the user who initiated the request.
   */
  userId?: number;

  /**
   * The auth details to check.
   *
   * Optional because there are scenarios where no auth options are required such as
   * using the user ID.
   */
  authOptions?: TDocumentAuthMethods;
};

const getUserByEmail = async (email: string) => {
  return await db.query.users.findFirst({
    where: eq(users.email, email),
    columns: {
      id: true,
    },
  });
};

/**
 * Whether the recipient is authorized to perform the requested operation on a
 * document, given the provided auth options.
 *
 * @returns True if the recipient can perform the requested operation.
 */
export const isRecipientAuthorized = async ({
  type,
  documentAuthOptions,
  recipient,
  userId,
  authOptions,
}: IsRecipientAuthorizedOptions): Promise<boolean> => {
  const { derivedRecipientAccessAuth, derivedRecipientActionAuth } = extractDocumentAuthMethods({
    documentAuth: documentAuthOptions,
    recipientAuth: recipient.authOptions,
  });

  const authMethods: Array<TDocumentAuth> = match(type)
    .with("ACCESS", () => derivedRecipientAccessAuth)
    .with("ACCESS_2FA", () =>
      // Account access is checked separately; it cannot substitute for a required code at completion.
      derivedRecipientAccessAuth.filter(
        (method) =>
          method === DocumentAuth.TWO_FACTOR_AUTH ||
          method === DocumentAuth.EXTERNAL_TWO_FACTOR_AUTH,
      ),
    )
    .with("ACTION", () => derivedRecipientActionAuth)
    .exhaustive();

  // Early true return when auth is not required.
  if (
    authMethods.length === 0 ||
    authMethods.some((method) => method === DocumentAuth.EXPLICIT_NONE)
  ) {
    return true;
  }

  // Early true return for ACCESS auth if all methods are 2FA since validation happens in ACCESS_2FA.
  if (
    type === "ACCESS" &&
    authMethods.every(
      (method) =>
        method === DocumentAuth.TWO_FACTOR_AUTH || method === DocumentAuth.EXTERNAL_TWO_FACTOR_AUTH,
    )
  ) {
    return true;
  }

  // Create auth options when none are passed for account.
  if (!authOptions && authMethods.some((method) => method === DocumentAuth.ACCOUNT)) {
    authOptions = {
      type: DocumentAuth.ACCOUNT,
    };
  }

  // Authentication required does not match provided method.
  if (!authOptions || !authMethods.includes(authOptions.type)) {
    return false;
  }

  return await match(authOptions)
    .with({ type: DocumentAuth.ACCOUNT }, async () => {
      if (!userId) {
        return false;
      }

      const recipientUser = await getUserByEmail(recipient.email);

      if (!recipientUser) {
        return false;
      }

      return recipientUser.id === userId;
    })
    .with({ type: DocumentAuth.PASSKEY }, async ({ authenticationResponse, tokenReference }) => {
      if (!userId) {
        return false;
      }

      return await isPasskeyStepUpValid({
        userId,
        authenticationResponse,
        tokenReference,
      });
    })
    .with({ type: DocumentAuth.TWO_FACTOR_AUTH }, async ({ token, method }) => {
      if (type === "ACCESS") {
        return true;
      }

      if (type === "ACCESS_2FA" && method === "email") {
        return await validateTwoFactorTokenFromEmail({
          envelopeId: recipient.envelopeId,
          email: recipient.email,
          code: token,
          window: 10, // 5 minutes worth of tokens
        });
      }

      if (!userId) {
        return false;
      }

      // For ACTION auth or authenticator method, use TOTP
      return await verifyTwoFactorAuthenticationToken({
        userId,
        totpCode: token,
        window: 10, // 5 minutes worth of tokens
      });
    })
    .with({ type: DocumentAuth.EXTERNAL_TWO_FACTOR_AUTH }, async ({ token }) => {
      if (type === "ACCESS") {
        return true;
      }

      return await External2FA.validateCode({
        envelopeId: recipient.envelopeId,
        recipientId: recipient.id,
        code: token,
      });
    })
    .with({ type: DocumentAuth.PASSWORD }, async ({ password }) => {
      if (!userId) {
        return false;
      }

      return await verifyPassword({
        userId,
        password,
      });
    })
    .with({ type: DocumentAuth.EXPLICIT_NONE }, () => {
      return true;
    })
    .exhaustive();
};
