import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType, ReadStatus, SendStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs, envelopes, recipients } from "../../../db/schema/index";
import { triggerWebhook } from "../webhooks/trigger/trigger-webhook";

export type ViewedDocumentOptions = {
  token: string;
  recipientAccessAuth?: Array<TDocumentAccessAuthTypes>;
  requestMetadata?: RequestMetadata;
};

export const viewedDocument = async ({
  token,
  recipientAccessAuth,
  requestMetadata,
}: ViewedDocumentOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: and(
      eq(recipients.token, token),
      inArray(
        recipients.envelopeId,
        db
          .select({ id: envelopes.id })
          .from(envelopes)
          .where(eq(envelopes.type, EnvelopeType.DOCUMENT)),
      ),
    ),
  });

  if (!recipient) {
    return;
  }

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_VIEWED,
      envelopeId: recipient.envelopeId,
      user: {
        name: recipient.name,
        email: recipient.email,
      },
      requestMetadata,
      data: {
        recipientEmail: recipient.email,
        recipientId: recipient.id,
        recipientName: recipient.name,
        recipientRole: recipient.role,
        accessAuth: recipientAccessAuth ?? [],
      },
    }),
  );

  // Early return if already opened.
  if (recipient.readStatus === ReadStatus.OPENED) {
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(recipients)
      .set({
        // This handles cases where distribution is done manually
        sendStatus: SendStatus.SENT,
        readStatus: ReadStatus.OPENED,
        // Only set sentAt if not already set (email may have been sent before they opened).
        ...(!recipient.sentAt ? { sentAt: new Date() } : null),
      })
      .where(eq(recipients.id, recipient.id));

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_OPENED,
        envelopeId: recipient.envelopeId,
        user: {
          name: recipient.name,
          email: recipient.email,
        },
        requestMetadata,
        data: {
          recipientEmail: recipient.email,
          recipientId: recipient.id,
          recipientName: recipient.name,
          recipientRole: recipient.role,
          accessAuth: recipientAccessAuth ?? [],
        },
      }),
    );
  });

  // Don't schedule reminders for manually distributed documents —
  // there's no email pathway to send them through.

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, recipient.envelopeId),
    with: {
      documentMeta: true,
      recipients: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  await triggerWebhook({
    event: WEBHOOK_EVENT_TYPE.DOCUMENT_OPENED,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelope)),
    userId: envelope.userId,
    teamId: envelope.teamId,
  });
};
