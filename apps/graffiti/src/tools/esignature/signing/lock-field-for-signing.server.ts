import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { assertRecipientNotExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, exists } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import { lockEnvelope } from "../documents/lock-envelope.server";
import { getRecipientFieldsCondition } from "../documents/recipient-conditions.server";

export type LockFieldForSigningOptions = {
  envelopeId: string;
  fieldId: string;
  /** The recipient acting on the field: an assistant when prefilling another recipient's field. */
  recipientId: number;
  /** The link they opened. It stops matching when the contract is handed to someone else. */
  token: string;
};

/**
 * Locks the envelope and re-reads the field and its recipients. Decide what to write from the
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
    where: (field) =>
      and(
        eq(field.id, fieldId),
        eq(field.envelopeId, envelopeId),
        exists(
          tx
            .select({ id: recipients.id })
            .from(recipients)
            .where(
              and(
                eq(recipients.id, field.recipientId),
                getRecipientFieldsCondition({
                  recipient,
                  allowAssistantAccessToOtherRecipients: true,
                }),
              ),
            ),
        ),
      ),
    with: {
      recipient: true,
    },
  });

  if (!field) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Field ${fieldId} not found`,
    });
  }

  assertRecipientNotExpired(recipient);
  assertRecipientNotExpired(field.recipient);

  if (
    recipient.signingStatus === SigningStatus.SIGNED ||
    field.recipient.signingStatus === SigningStatus.SIGNED
  ) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipient ${recipient.id} has already signed`,
    });
  }

  return {
    recipient,
    field,
  };
};
