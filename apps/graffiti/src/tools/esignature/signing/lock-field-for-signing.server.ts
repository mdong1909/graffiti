import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { assertRecipientNotExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { fields, recipients } from "../../../../db/schema/index";
import { lockEnvelope } from "../documents/lock-envelope.server";

export type LockFieldForSigningOptions = {
  envelopeId: string;
  fieldId: string;
  recipientId: number;
  /** The link they opened. It stops matching when the contract is handed to someone else. */
  token: string;
};

/**
 * Locks the envelope and re-reads the field and its recipient. Decide what to write from the
 * returned rows, not from reads made before this.
 */
export const lockFieldForSigning = async (
  tx: Tx,
  { envelopeId, fieldId, recipientId, token }: LockFieldForSigningOptions,
) => {
  const envelope = await lockEnvelope(tx, envelopeId);

  if (envelope.deletedAt) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Document ${envelopeId} has been deleted`,
    });
  }

  if (envelope.status !== DocumentStatus.PENDING) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Document ${envelopeId} must be pending for signing`,
    });
  }

  const recipient = await tx.query.recipients.findFirst({
    where: and(
      eq(recipients.id, recipientId),
      eq(recipients.envelopeId, envelopeId),
      eq(recipients.token, token),
    ),
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Recipient ${recipientId} not found`,
    });
  }

  const field = await tx.query.fields.findFirst({
    where: and(
      eq(fields.id, fieldId),
      eq(fields.envelopeId, envelopeId),
      eq(fields.recipientId, recipient.id),
    ),
  });

  if (!field) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Field ${fieldId} not found`,
    });
  }

  assertRecipientNotExpired(recipient);

  if (recipient.signingStatus === SigningStatus.SIGNED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipient ${recipient.id} has already signed`,
    });
  }

  return {
    recipient,
    field,
  };
};
