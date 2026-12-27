import { resolveExpiresAt } from "@graffiti/shared/constants/envelope-expiration.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentStatus,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  getRecipientsInActiveSigningStep,
  isRecipientTurnBySigningOrder,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import { documentAuditLogs, envelopes, users } from "../../../../db/schema/index";
import { recordEvent } from "../../../server/events/record-event";
import { jobs } from "../../../server/jobs/client";
import { handOverRecipient } from "../signing/hand-over-recipient.server";
import { findSigner } from "../signing/signer-account.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { lockEnvelope } from "./lock-envelope.server";

export type ReplaceSignerOptions = {
  envelopeId: string;
  recipientId: number;
  userId: number;
  estateId: number;
  person: {
    name: string;
    email: string;
  };
  requestMetadata: ApiRequestMetadata;
};

/**
 * Puts someone else in the place of a signer whose account was switched off before they acted. It is the one change to
 * who signs a contract that is already out, because otherwise nobody could ever finish it.
 */
export const replaceSigner = async ({
  envelopeId,
  recipientId,
  userId,
  estateId,
  person,
  requestMetadata,
}: ReplaceSignerOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId,
    estateId,
    permission: "esignature.send",
  });

  const viewableEnvelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    columns: {
      id: true,
    },
  });

  if (!viewableEnvelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const newPerson = {
    name: person.name.trim(),
    email: person.email.trim().toLowerCase(),
  };

  const { envelope, canActNow } = await db.transaction(async (tx) => {
    const { status, deletedAt } = await lockEnvelope(tx, viewableEnvelope.id);

    if (status !== DocumentStatus.PENDING || deletedAt) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "A signer can only be replaced while the document is out for signing",
      });
    }

    const envelope = await tx.query.envelopes.findFirst({
      where: eq(envelopes.id, viewableEnvelope.id),
      with: {
        documentMeta: true,
        recipients: true,
      },
    });

    const recipient = envelope?.recipients.find(({ id }) => id === recipientId);

    if (!envelope || !recipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Recipient not found",
      });
    }

    await assertSignerHasLeft(tx, {
      recipient,
      estateId: envelope.estateId,
    });

    const otherRecipients = envelope.recipients.filter(({ id }) => id !== recipient.id);

    if (otherRecipients.some(({ email }) => email.trim().toLowerCase() === newPerson.email)) {
      throwAlreadyOnDocument();
    }

    const newRecipient = await handOverRecipient(tx, {
      recipient,
      person: newPerson,
      expiresAt: resolveExpiresAt(),
    });

    const newSigner = await findSigner(tx, {
      recipient: newRecipient,
      estateId: envelope.estateId,
    });

    if (newSigner.type === "ACCOUNT") {
      if (!newSigner.isActive) {
        throw new AppError("REPLACEMENT_SWITCHED_OFF", {
          message: "The replacement's account is switched off",
        });
      }

      // The same person may be on the contract under an older address.
      if (otherRecipients.some((other) => other.userId === newSigner.userId)) {
        throwAlreadyOnDocument();
      }
    }

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_REPLACED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          recipientId: recipient.id,
          recipientRole: recipient.role,
          recipientName: newRecipient.name,
          recipientEmail: newRecipient.email,
          previousRecipientName: recipient.name,
          previousRecipientEmail: recipient.email,
        },
      }),
    );

    await recordEvent(tx, {
      kind: "esignature.signerReplaced",
      estateId: envelope.estateId,
      actor: {
        userId,
      },
      thingId: envelope.id,
      data: {
        title: envelope.title,
        from: recipient.name || recipient.email,
        to: newRecipient.name || newRecipient.email,
      },
    });

    const currentRecipients = [...otherRecipients, newRecipient];
    const sequencing = { strictlySequential: isTspEnvelope(envelope) };

    const canActNow =
      envelope.documentMeta.signingOrder !== DocumentSigningOrder.SEQUENTIAL ||
      (getRecipientsInActiveSigningStep(currentRecipients, sequencing).some(
        ({ id }) => id === recipient.id,
      ) &&
        isRecipientTurnBySigningOrder(currentRecipients, newRecipient, sequencing));

    return {
      envelope,
      canActNow,
    };
  });

  // Someone whose turn comes later is emailed when it does, like any other signer.
  if (canActNow && envelope.documentMeta.distributionMethod !== DocumentDistributionMethod.NONE) {
    await jobs.triggerJob({
      name: "send.signing.requested.email",
      payload: {
        userId: envelope.userId,
        envelopeId: envelope.id,
        recipientId,
        requestMetadata: requestMetadata.requestMetadata,
      },
    });
  }
};

const assertSignerHasLeft = async (
  tx: Tx,
  { recipient, estateId }: { recipient: Recipient; estateId: number },
) => {
  if (recipient.role === RecipientRole.CC || recipient.signingStatus !== SigningStatus.NOT_SIGNED) {
    throw new AppError("RECIPIENT_ALREADY_ACTED", {
      message: `Recipient ${recipient.id} has nothing left to sign`,
    });
  }

  const signer = await findSigner(tx, { recipient, estateId });

  if (signer.type === "ACCOUNT") {
    // Held so the account is not switched back on before this is stored, and read again because it may just have been.
    await tx
      .select({
        id: users.id,
      })
      .from(users)
      .where(eq(users.id, signer.userId))
      .for("share");

    const currentSigner = await findSigner(tx, { recipient, estateId });

    if (currentSigner.type === "ACCOUNT" && !currentSigner.isActive) {
      return;
    }
  }

  throw new AppError("RECIPIENT_STILL_ACTIVE", {
    message: `Recipient ${recipient.id} can still sign`,
  });
};

const throwAlreadyOnDocument = () => {
  throw new AppError("RECIPIENT_ALREADY_ON_DOCUMENT", {
    message: "This person is already on the document",
  });
};
