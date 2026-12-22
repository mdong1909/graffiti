import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus, EnvelopeType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { assertRecipientNotExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  documentMetas,
  envelopes,
  recipients,
} from "../../../../db/schema/index";
// This is closely related to `reject-document-on-behalf-of.ts` but is intentionally
// kept as a separate method rather than merged into one. This file focuses on
// rejection from a recipient perspective (the recipient rejecting via their token),
// whereas `reject-document-on-behalf-of.ts` focuses on it from an API/programmatic
// perspective (an authenticated API user acting on behalf of a recipient).
//
// Code changes in one should probably be mirrored to the other, particularly in
// relation to the jobs triggered after a rejection.
import { jobs } from "../../../server/jobs/client";
import { assertSenderNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { unsafeBuildEnvelopeIdCondition } from "../documents/get-envelope-by-id.server";
import { lockEnvelope } from "../documents/lock-envelope.server";
import { lockSigner } from "./signer-account.server";

export type RejectDocumentWithTokenOptions = {
  token: string;
  id: EnvelopeIdOptions;
  reason: string;

  /**
   * The signed-in person, if any.
   */
  viewerId?: number;
  requestMetadata?: RequestMetadata;
};

export async function rejectDocumentWithToken({
  token,
  id,
  reason,
  viewerId,
  requestMetadata,
}: RejectDocumentWithTokenOptions) {
  // Find the recipient and document in a single query
  const recipient = await db.query.recipients.findFirst({
    where: and(
      eq(recipients.token, token),
      inArray(
        recipients.envelopeId,
        db
          .select({ id: envelopes.id })
          .from(envelopes)
          .where(unsafeBuildEnvelopeIdCondition(id, EnvelopeType.DOCUMENT)),
      ),
    ),
    with: {
      envelope: true,
    },
  });

  const envelope = recipient?.envelope;

  if (!recipient || !envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document or recipient not found",
    });
  }

  await assertSenderNotDisabled({ envelopeId: envelope.id });

  if (envelope.status !== DocumentStatus.PENDING) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Document ${envelope.id} must be pending to reject`,
    });
  }

  if (recipient.signingStatus !== SigningStatus.NOT_SIGNED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipient ${recipient.id} has already actioned this document`,
    });
  }

  assertRecipientNotExpired(recipient);

  // Update the recipient status to rejected
  const updatedRecipient = await db.transaction(async (tx) => {
    const lockedEnvelope = await lockEnvelope(tx, envelope.id);

    if (lockedEnvelope.status !== DocumentStatus.PENDING) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Document ${envelope.id} must be pending to reject`,
      });
    }

    const [lockedRecipient, documentMeta] = await Promise.all([
      tx.query.recipients.findFirst({
        where: and(
          eq(recipients.id, recipient.id),
          eq(recipients.envelopeId, envelope.id),
          // Handing the contract to someone else gives them a new token, so the old link no longer matches here.
          eq(recipients.token, token),
        ),
      }),
      tx.query.documentMetas.findFirst({
        where: eq(documentMetas.id, envelope.documentMetaId),
        columns: {
          allowDocumentRejection: true,
        },
      }),
    ]);

    if (!documentMeta) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: `Document meta for ${envelope.id} not found`,
      });
    }

    if (!lockedRecipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document or recipient not found",
      });
    }

    if (lockedRecipient.signingStatus !== SigningStatus.NOT_SIGNED) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Recipient ${recipient.id} has already actioned this document`,
      });
    }

    if (!documentMeta.allowDocumentRejection) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Document ${envelope.id} does not allow rejection`,
      });
    }

    const signer = await lockSigner(tx, {
      recipient: lockedRecipient,
      teamId: envelope.teamId,
      viewerId,
    });

    const userId = signer.type === "ACCOUNT" ? signer.userId : null;

    const [updatedRecipient] = await tx
      .update(recipients)
      .set({
        userId,
        signedAt: new Date(),
        signingStatus: SigningStatus.REJECTED,
        rejectionReason: reason,
      })
      .where(eq(recipients.id, recipient.id))
      .returning();

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        envelopeId: envelope.id,
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED,
        user: {
          id: userId,
          name: lockedRecipient.name,
          email: lockedRecipient.email,
        },
        data: {
          recipientEmail: lockedRecipient.email,
          recipientName: lockedRecipient.name,
          recipientId: lockedRecipient.id,
          recipientRole: lockedRecipient.role,
          reason,
        },
        requestMetadata,
      }),
    );

    return updatedRecipient;
  });

  // Trigger the seal document job to process the document asynchronously
  await jobs.triggerJob({
    name: "internal.seal-document",
    payload: {
      envelopeId: envelope.id,
      requestMetadata,
    },
  });

  // Send email notifications to the rejecting recipient
  await jobs.triggerJob({
    name: "send.signing.rejected.emails",
    payload: {
      recipientId: recipient.id,
      envelopeId: envelope.id,
    },
  });

  // Send cancellation emails to other recipients
  await jobs.triggerJob({
    name: "send.document.cancelled.emails",
    payload: {
      envelopeId: envelope.id,
      cancellationReason: reason,
      requestMetadata,
    },
  });

  return updatedRecipient;
}
