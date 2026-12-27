import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes } from "../../../../db/schema/index";
import { recordEvent } from "../../../server/events/record-event";
import { jobs } from "../../../server/jobs/client";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { lockEnvelope } from "./lock-envelope.server";

export type CancelDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  estateId: number;
  reason?: string;
  requestMetadata: ApiRequestMetadata;
};

export const cancelDocument = async ({
  id,
  userId,
  estateId,
  reason,
  requestMetadata,
}: CancelDocumentOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    estateId,
    permission: "esignature.send",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const updatedEnvelope = await db.transaction(async (tx) => {
    const { status } = await lockEnvelope(tx, envelope.id);

    if (status !== DocumentStatus.PENDING) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Only pending documents can be cancelled",
      });
    }

    const [updated] = await tx
      .update(envelopes)
      .set({
        status: DocumentStatus.CANCELLED,
        completedAt: new Date(),
      })
      .where(eq(envelopes.id, envelope.id))
      .returning();

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        envelopeId: envelope.id,
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_CANCELLED,
        metadata: requestMetadata,
        data: {
          reason,
        },
      }),
    );

    await recordEvent(tx, {
      kind: "esignature.cancelled",
      estateId: updated.estateId,
      actor: {
        userId,
      },
      thingId: updated.id,
      data: {
        title: updated.title,
        reason: reason?.trim() || null,
      },
    });

    return updated;
  });

  // Send cancellation emails to recipients via the resilient background job.
  await jobs.triggerJob({
    name: "send.document.cancelled.emails",
    payload: {
      envelopeId: envelope.id,
      cancellationReason: reason,
      requestMetadata: requestMetadata.requestMetadata,
    },
  });

  return updatedEnvelope;
};
