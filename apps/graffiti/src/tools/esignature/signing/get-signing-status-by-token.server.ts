import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";

export type EnvelopeSigningStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "REJECTED";

/**
 * Where the document of the recipient holding `token` is in signing. `PROCESSING` means every signer is done, or one
 * rejected, and the document is being sealed. Documents only: a template has no signing.
 */
export const getSigningStatusByToken = async ({
  token,
}: {
  token: string;
}): Promise<EnvelopeSigningStatus> => {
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
        columns: {
          id: true,
          name: true,
          email: true,
          signingStatus: true,
          role: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  if (envelope.status === DocumentStatus.REJECTED) {
    return "REJECTED";
  }

  if (envelope.status === DocumentStatus.COMPLETED) {
    return "COMPLETED";
  }

  const isComplete =
    envelope.recipients.some((recipient) => recipient.signingStatus === SigningStatus.REJECTED) ||
    envelope.recipients.every(
      (recipient) =>
        recipient.role === RecipientRole.CC || recipient.signingStatus === SigningStatus.SIGNED,
    );

  return isComplete ? "PROCESSING" : "PENDING";
};
