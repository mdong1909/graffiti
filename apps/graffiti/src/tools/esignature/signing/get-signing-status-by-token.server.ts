import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Envelope, Recipient } from "@graffiti/shared/records/rows.ts";
import type { TSigningStatus } from "@graffiti/shared/types/signing/recipient-signing.ts";
import { eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";

/**
 * Where the document of the recipient holding `token` is in signing.
 */
export const getSigningStatusByToken = async ({
  token,
}: {
  token: string;
}): Promise<TSigningStatus> => {
  const envelope = await db.query.envelopes.findFirst({
    where: inArray(
      envelopes.id,
      db
        .select({
          envelopeId: recipients.envelopeId,
        })
        .from(recipients)
        .where(eq(recipients.token, token)),
    ),
    columns: {
      status: true,
      deletedAt: true,
    },
    with: {
      recipients: {
        columns: {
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

  return toSigningStatus(envelope);
};

type SigningEnvelope = Pick<Envelope, "status" | "deletedAt"> & {
  recipients: Array<Pick<Recipient, "signingStatus" | "role">>;
};

/**
 * `PROCESSING` means every signer is done, or one rejected, and the document is being sealed.
 */
export const toSigningStatus = (envelope: SigningEnvelope): TSigningStatus => {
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

  // Before the cancelled check: a document cancelled while it is being sealed still ends up sealed.
  if (isComplete) {
    return "PROCESSING";
  }

  const isCancelled = envelope.status === DocumentStatus.CANCELLED || envelope.deletedAt !== null;

  return isCancelled ? "CANCELLED" : "PENDING";
};
