import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType, ReadStatus, SendStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, recipients } from "../../../../db/schema/index";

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
      .where(and(eq(recipients.id, recipient.id), eq(recipients.token, token)));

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
};
