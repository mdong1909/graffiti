import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs, recipients } from "../../../db/schema/index";
import {
  assertEnvelopeIsDraft,
  lockDraftEnvelope,
} from "../../tools/esignature/documents/lock-draft-envelope.server";
import { jobs } from "../jobs/client";

export type AdminDeleteRecipientOptions = {
  recipientId: number;
  reason: string;
  requestMetadata: ApiRequestMetadata;
};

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

  assertEnvelopeIsDraft(envelope);

  const deletedRecipient = await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

    const [deleted] = await tx.delete(recipients).where(eq(recipients.id, recipientId)).returning();

    if (!deleted) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Recipient not found",
      });
    }

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_DELETED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          recipientEmail: deleted.email,
          recipientName: deleted.name,
          recipientId: deleted.id,
          recipientRole: deleted.role,
          removedByAdmin: true,
          reason,
        },
      }),
    );

    return deleted;
  });

  await jobs.triggerJob({
    name: "send.admin.recipient.removed.emails",
    payload: {
      envelopeId: envelope.id,
      recipientEmail: deletedRecipient.email,
      recipientName: deletedRecipient.name,
    },
  });

  return deletedRecipient;
};
