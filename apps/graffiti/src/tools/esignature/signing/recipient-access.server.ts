import { validateTwoFactorTokenFromEmail } from "@graffiti/server/2fa/email/validate-2fa-token-from-email.ts";
import type { Envelope, Recipient } from "@graffiti/shared/records/rows.ts";
import type { TDocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { DocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { recipients, users } from "../../../../db/schema/index";
import { verifyTwoFactorAuthenticationToken } from "../../../server/2fa/verify-2fa-token";
import { findSigner, getSignerAccess } from "./signer-account.server";
import type { SignerAccess } from "./signer-account.server";

/**
 * Who is behind a signing link and whether the person at this browser may use it. Null for a token no recipient has.
 *
 * Every page, route and file a signing link opens asks this first. An `AppError` or page made from the answer must not
 * say whose link it is or that they have an account.
 */
export const findRecipientAccess = async ({
  token,
  viewerId,
}: {
  token: string;
  viewerId: number | undefined;
}) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
    columns: {
      id: true,
      userId: true,
      email: true,
      role: true,
      signingStatus: true,
      authOptions: true,
    },
    with: {
      envelope: {
        columns: {
          estateId: true,
          authOptions: true,
        },
      },
    },
  });

  if (!recipient) {
    return null;
  }

  const signer = await findSigner(db, {
    recipient,
    estateId: recipient.envelope.estateId,
  });

  const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
    documentAuth: recipient.envelope.authOptions,
    recipientAuth: recipient.authOptions,
  });

  const isAccountAskedOfVendor =
    signer.type === "LINK" && derivedRecipientAccessAuth.includes(DocumentAccessAuth.ACCOUNT);

  return {
    recipientId: recipient.id,
    signer,
    access: isAccountAskedOfVendor
      ? await getAccessByEmail(recipient.email, viewerId)
      : getSignerAccess(signer, viewerId),
  };
};

type IsAccessCodeValidOptions = {
  recipient: Pick<Recipient, "email" | "envelopeId" | "userId" | "role" | "signingStatus">;
  envelope: Pick<Envelope, "estateId">;
  viewerId: number | undefined;
  accessAuthOptions: TDocumentAccessAuth;
};

/**
 * Whether the code is the one emailed to the recipient, or comes from the authenticator app of the recipient's own
 * account.
 */
export const isAccessCodeValid = async ({
  recipient,
  envelope,
  viewerId,
  accessAuthOptions,
}: IsAccessCodeValidOptions) => {
  if (accessAuthOptions.type !== DocumentAccessAuth.TWO_FACTOR_AUTH) {
    return false;
  }

  if (accessAuthOptions.method === "email") {
    return await validateTwoFactorTokenFromEmail({
      envelopeId: recipient.envelopeId,
      email: recipient.email,
      code: accessAuthOptions.token,
      window: 10, // 5 minutes worth of tokens
    });
  }

  const signer = await findSigner(db, { recipient, estateId: envelope.estateId });

  const access =
    signer.type === "LINK"
      ? await getAccessByEmail(recipient.email, viewerId)
      : getSignerAccess(signer, viewerId);

  if (viewerId === undefined || access !== "ALLOWED") {
    return false;
  }

  return await verifyTwoFactorAuthenticationToken({
    userId: viewerId,
    totpCode: accessAuthOptions.token,
    window: 10, // 5 minutes worth of tokens
  });
};

const getAccessByEmail = async (
  email: string,
  viewerId: number | undefined,
): Promise<SignerAccess> => {
  if (viewerId === undefined) {
    return "SIGN_IN";
  }

  const viewer = await db.query.users.findFirst({
    where: eq(users.id, viewerId),
    columns: {
      email: true,
      banned: true,
    },
  });

  const isRecipient =
    viewer !== undefined &&
    !viewer.banned &&
    viewer.email.toLowerCase() === email.trim().toLowerCase();

  return isRecipient ? "ALLOWED" : "WRONG_ACCOUNT";
};
