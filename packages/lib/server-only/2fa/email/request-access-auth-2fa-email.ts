import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { envelopes, recipients } from "@graffiti/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { DateTime } from "luxon";

import { AppError, AppErrorCode } from "../../../errors/app-error";
import { DocumentAuth } from "../../../types/document-auth";
import type { RequestMetadata } from "../../../universal/extract-request-metadata";
import { extractDocumentAuthMethods } from "../../../utils/document-auth";
import { logger } from "../../../utils/logger";
import { assertRateLimit } from "../../rate-limit/rate-limit-middleware";
import { request2FAEmailRateLimit } from "../../rate-limit/rate-limits";
import { TWO_FACTOR_EMAIL_EXPIRATION_MINUTES } from "./constants";
import { send2FATokenEmail } from "./send-2fa-token-email";

export type RequestAccessAuth2FAEmailOptions = {
  token: string;
  requestMetadata: RequestMetadata;
};

/**
 * Emails the recipient holding `token` the code that opens a document whose access auth asks for two-factor auth.
 * A failure that is not an `AppError` answers as `Failed to send 2FA email`, so its cause stays in the server log.
 */
export const requestAccessAuth2FAEmail = async ({
  token,
  requestMetadata,
}: RequestAccessAuth2FAEmailOptions) => {
  try {
    assertRateLimit(
      await request2FAEmailRateLimit.check({
        ip: requestMetadata.ipAddress ?? "unknown",
        identifier: token,
      }),
    );

    const envelope = await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.type, EnvelopeType.DOCUMENT),
        inArray(
          envelopes.id,
          db
            .select({
              envelopeId: recipients.envelopeId,
            })
            .from(recipients)
            .where(eq(recipients.token, token)),
        ),
      ),
      with: {
        recipients: {
          where: eq(recipients.token, token),
        },
      },
    });

    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    const [recipient] = envelope.recipients;

    const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
      documentAuth: envelope.authOptions,
      recipientAuth: recipient.authOptions,
    });

    if (!derivedRecipientAccessAuth.includes(DocumentAuth.TWO_FACTOR_AUTH)) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "2FA is not required for this document",
      });
    }

    const expiresAt = DateTime.now().plus({ minutes: TWO_FACTOR_EMAIL_EXPIRATION_MINUTES });

    await send2FATokenEmail({
      token,
      envelopeId: envelope.id,
    });

    return {
      success: true,
      expiresAt: expiresAt.toJSDate(),
    };
  } catch (error) {
    logger.error({ err: error }, "Error sending access auth 2FA email");

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "Failed to send 2FA email",
      statusCode: 500,
    });
  }
};
