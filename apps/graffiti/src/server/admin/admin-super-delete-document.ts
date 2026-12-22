import { sendMail } from "@graffiti/email/mailer";
import { DocumentCancelTemplate } from "@graffiti/email/templates/document-cancel";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus, SendStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../db/client";
import { documentAuditLogs, envelopes } from "../../../db/schema/index";
import { getEmailContext } from "../email/get-email-context";

export type AdminSuperDeleteDocumentOptions = {
  envelopeId: string;
  requestMetadata?: RequestMetadata;
};

export const adminSuperDeleteDocument = async ({
  envelopeId,
  requestMetadata,
}: AdminSuperDeleteDocumentOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      recipients: true,
      documentMeta: true,
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const { replyToEmail } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const { status, user } = envelope;

  const isDocumentDeletedEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).documentDeleted;

  const recipientsToNotify = envelope.recipients.filter((recipient) =>
    isRecipientEmailValidForSending(recipient),
  );

  // if the document is pending, send cancellation emails to all recipients
  if (
    status === DocumentStatus.PENDING &&
    recipientsToNotify.length > 0 &&
    isDocumentDeletedEmailEnabled
  ) {
    await Promise.all(
      recipientsToNotify.map(async (recipient) => {
        if (recipient.sendStatus !== SendStatus.SENT) {
          return;
        }

        const assetBaseUrl = getAppUrl() || "http://localhost:3000";
        const template = createElement(DocumentCancelTemplate, {
          documentName: envelope.title,
          inviterName: user.name || undefined,
          inviterEmail: user.email,
          assetBaseUrl,
        });

        await sendMail({
          to: {
            address: recipient.email,
            name: recipient.name,
          },
          replyTo: replyToEmail,
          subject: "Document Cancelled",
          react: template,
        });
      }),
    );
  }

  // always hard delete if deleted from admin
  return await db.transaction(async (tx) => {
    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        envelopeId,
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELETED,
        user,
        requestMetadata,
        data: {
          type: "HARD",
        },
      }),
    );

    const [deleted] = await tx.delete(envelopes).where(eq(envelopes.id, envelopeId)).returning();

    return deleted;
  });
};
