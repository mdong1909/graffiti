import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { recipients } from "@graffiti/db/schema";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { assertRecipientAccess2FA } from "@graffiti/lib/server-only/document/assert-recipient-access-2fa";
import { completeDocumentWithToken } from "@graffiti/lib/server-only/document/complete-document-with-token";
import { assertSenderNotDisabled } from "@graffiti/lib/server-only/user/assert-user-not-disabled";
import { isTspEnvelope } from "@graffiti/lib/types/signature-level";
import type { TCompleteDocumentWithTokenRequest } from "@graffiti/lib/types/signing/recipient-signing";
import type { RequestMetadata } from "@graffiti/lib/universal/extract-request-metadata";
import { logger } from "@graffiti/lib/utils/logger";
import { and, eq, exists } from "drizzle-orm";

import { prepareCscRecipientSigning } from "./csc/prepare-recipient-signing";

export type CompleteRecipientSigningOptions = TCompleteDocumentWithTokenRequest & {
  token: string;
  userId?: number;
  requestMetadata: RequestMetadata;
};

/**
 * Completes the recipient's signing from the signing page. A TSP (AES/QES) envelope signs through the CSC flow, so
 * it answers the redirect that starts the credential-scope OAuth round-trip instead.
 */
export const completeRecipientSigning = async ({
  token,
  envelopeId,
  accessAuthOptions,
  nextSigner,
  recipientOverride,
  userId,
  requestMetadata,
}: CompleteRecipientSigningOptions) => {
  try {
    // TSP envelopes branch off before any SES side effect.
    const envelope = await db.query.envelopes.findFirst({
      where: (envelope) =>
        and(
          eq(envelope.type, EnvelopeType.DOCUMENT),
          eq(envelope.id, envelopeId),
          exists(
            db
              .select({
                id: recipients.id,
              })
              .from(recipients)
              .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.token, token))),
          ),
        ),
      columns: {
        id: true,
        authOptions: true,
        signatureLevel: true,
        userId: true,
      },
      with: {
        recipients: {
          where: (recipient, { eq }) => eq(recipient.token, token),
        },
      },
    });

    // The most common cause is a stale signing page: the document was deleted, or the recipient removed, after the
    // link was opened.
    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found for the provided signing token",
        statusCode: 404,
      });
    }

    // Checked here as well as inside `completeDocumentWithToken` so the TSP branch below is covered.
    await assertSenderNotDisabled({ userId: envelope.userId });

    if (isTspEnvelope(envelope)) {
      // The CSC flow signs outside `completeDocumentWithToken`, so the access 2FA is checked here.
      await assertRecipientAccess2FA({
        envelope,
        recipient: envelope.recipients[0],
        accessAuthOptions,
        userId,
        requestMetadata,
      });

      return await prepareCscRecipientSigning({
        recipientToken: token,
        requestMetadata,
      });
    }

    await completeDocumentWithToken({
      token,
      id: {
        type: "envelopeId",
        id: envelopeId,
      },
      accessAuthOptions,
      nextSigner,
      recipientOverride,
      userId,
      requestMetadata,
    });

    return { status: "SIGNED" as const };
  } catch (error) {
    // A retried, stale or concurrent duplicate completion resolves as done, so the page moves on to the completed
    // screen instead of showing an error for a signed document.
    if (error instanceof AppError && error.code === AppErrorCode.RECIPIENT_ALREADY_SIGNED) {
      logger.info({
        message: "Recipient attempted to complete a document they have already signed",
      });

      return { status: "ALREADY_SIGNED" as const };
    }

    logger.error({ err: error }, "Error completing document with token");

    throw error;
  }
};
