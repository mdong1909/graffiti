import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentSigningOrder,
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  getRecipientsInActiveSigningStep,
  isRecipientTurnBySigningOrder,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { asc, eq, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs, recipients } from "../../../db/schema/index";
import { assertEnvelopeMutable } from "../../tools/esignature/documents/assert-envelope-mutable.server";
import { jobs } from "../jobs/client";

export type AdminDeleteRecipientOptions = {
  recipientId: number;
  reason: string;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Unlike `deleteEnvelopeRecipient` this is not team scoped and allows removing
 * recipients who have opened the document or inserted fields, as long as they
 * have not signed.
 */
export const adminDeleteRecipient = async ({
  recipientId,
  reason,
  requestMetadata,
}: AdminDeleteRecipientOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, recipientId),
    with: {
      envelope: {
        columns: {
          id: true,
          type: true,
          status: true,
          signatureLevel: true,
          completedAt: true,
          userId: true,
        },
        with: {
          documentMeta: {
            columns: {
              signingOrder: true,
            },
          },
        },
      },
    },
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found",
    });
  }

  const { envelope } = recipient;

  if (envelope.type !== EnvelopeType.DOCUMENT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Recipient does not belong to a document",
    });
  }

  if (envelope.completedAt) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Document already complete",
    });
  }

  if (recipient.signingStatus === SigningStatus.SIGNED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Recipient has already completed signing",
    });
  }

  // The TSP (AES/QES) lock protects WYSIWYS and is not bypassed for admins.
  await assertEnvelopeMutable(envelope);

  const deletedRecipient = await db.transaction(async (tx) => {
    await assertEnvelopeMutable(envelope, tx);

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_DELETED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          recipientEmail: recipient.email,
          recipientName: recipient.name,
          recipientId: recipient.id,
          recipientRole: recipient.role,
          removedByAdmin: true,
          reason,
        },
      }),
    );

    const [deleted] = await tx.delete(recipients).where(eq(recipients.id, recipientId)).returning();

    return deleted;
  });

  const shouldNotifyRecipient =
    recipient.sendStatus === SendStatus.SENT && recipient.role !== RecipientRole.CC;

  await jobs.triggerJob({
    name: "send.admin.recipient.removed.emails",
    payload: {
      envelopeId: envelope.id,
      recipientEmail: recipient.email,
      recipientName: recipient.name,
      notifyRecipient: shouldNotifyRecipient,
    },
  });

  // The removed recipient may have been the only thing blocking completion or
  // the next sequential step, so seal or advance as the signing flow would.
  if (envelope.status !== DocumentStatus.PENDING) {
    return deletedRecipient;
  }

  const remainingRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelope.id),
    columns: {
      id: true,
      role: true,
      signingOrder: true,
      signingStatus: true,
      sendStatus: true,
    },
    orderBy: [sql`${recipients.signingOrder} asc nulls last`, asc(recipients.id)],
  });

  const signableRecipients = remainingRecipients.filter(
    (recipient) => recipient.role !== RecipientRole.CC,
  );

  // A document left with no signers stays pending rather than sealing with no signatures.
  const haveAllRecipientsSigned =
    signableRecipients.length > 0 &&
    signableRecipients.every((recipient) => recipient.signingStatus === SigningStatus.SIGNED);

  if (haveAllRecipientsSigned) {
    await jobs.triggerJob({
      name: "internal.seal-document",
      payload: {
        envelopeId: envelope.id,
        requestMetadata: requestMetadata.requestMetadata,
      },
    });

    return deletedRecipient;
  }

  if (envelope.documentMeta?.signingOrder !== DocumentSigningOrder.SEQUENTIAL) {
    return deletedRecipient;
  }

  const recipientsToSend = getRecipientsInActiveSigningStep(remainingRecipients, {
    strictlySequential: isTspEnvelope(envelope),
  }).filter(
    (recipient) =>
      recipient.sendStatus !== SendStatus.SENT &&
      isRecipientTurnBySigningOrder(remainingRecipients, recipient, {
        strictlySequential: isTspEnvelope(envelope),
      }),
  );

  if (recipientsToSend.length === 0) {
    return deletedRecipient;
  }

  await Promise.allSettled(
    recipientsToSend.map(async (recipient) =>
      jobs.triggerJob({
        name: "send.signing.requested.email",
        payload: {
          userId: envelope.userId,
          envelopeId: envelope.id,
          recipientId: recipient.id,
          requestMetadata: requestMetadata.requestMetadata,
        },
      }),
    ),
  );

  return deletedRecipient;
};
