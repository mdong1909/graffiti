import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { DocumentStatus, SendStatus } from '@graffiti/db/enums';
import { documentAuditLogs, envelopes } from '@graffiti/db/schema';
import DocumentCancelTemplate from '@graffiti/email/templates/document-cancel';
import { createElement } from 'react';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../types/document-audit-logs';
import { extractDerivedDocumentEmailSettings } from '../../types/document-email';
import type { RequestMetadata } from '../../universal/extract-request-metadata';
import { createDocumentAuditLogData } from '../../utils/document-audit-logs';
import { isRecipientEmailValidForSending } from '../../utils/recipients';
import { renderEmail } from '../../utils/render-email';
import { getEmailContext } from '../email/get-email-context';

export type AdminSuperDeleteDocumentOptions = {
  envelopeId: string;
  requestMetadata?: RequestMetadata;
};

export const adminSuperDeleteDocument = async ({ envelopeId, requestMetadata }: AdminSuperDeleteDocumentOptions) => {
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
      message: 'Document not found',
    });
  }

  const { branding, senderEmail, replyToEmail, emailTransport } = await getEmailContext({
    emailType: 'RECIPIENT',
    source: {
      type: 'team',
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const { status, user } = envelope;

  const isDocumentDeletedEmailEnabled = extractDerivedDocumentEmailSettings(envelope.documentMeta).documentDeleted;

  const recipientsToNotify = envelope.recipients.filter((recipient) => isRecipientEmailValidForSending(recipient));

  // if the document is pending, send cancellation emails to all recipients
  if (status === DocumentStatus.PENDING && recipientsToNotify.length > 0 && isDocumentDeletedEmailEnabled) {
    await Promise.all(
      recipientsToNotify.map(async (recipient) => {
        if (recipient.sendStatus !== SendStatus.SENT) {
          return;
        }

        const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
        const template = createElement(DocumentCancelTemplate, {
          documentName: envelope.title,
          inviterName: user.name || undefined,
          inviterEmail: user.email,
          assetBaseUrl,
        });

        const [html, text] = await Promise.all([
          renderEmail(template, { branding }),
          renderEmail(template, {
            branding,
            plainText: true,
          }),
        ]);

        await emailTransport.sendMail({
          to: {
            address: recipient.email,
            name: recipient.name,
          },
          from: senderEmail,
          replyTo: replyToEmail,
          subject: 'Document Cancelled',
          html,
          text,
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
          type: 'HARD',
        },
      }),
    );

    const [deleted] = await tx.delete(envelopes).where(eq(envelopes.id, envelopeId)).returning();

    return deleted;
  });
};
