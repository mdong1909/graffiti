import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { documentAuditLogs, envelopes, recipients } from '@graffiti/db/schema';
import { AccessAuth2FAEmailTemplate } from '@graffiti/email/templates/access-auth-2fa';
import { isRecipientEmailValidForSending } from '@graffiti/lib/utils/recipients';
import { and, eq } from 'drizzle-orm';
import { createElement } from 'react';

import { sendMail } from '@graffiti/email/mailer';
import { getAppUrl } from '../../../constants/app';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../../types/document-audit-logs';
import { createDocumentAuditLogData } from '../../../utils/document-audit-logs';
import { getEmailContext } from '../../email/get-email-context';
import { TWO_FACTOR_EMAIL_EXPIRATION_MINUTES } from './constants';
import { generateTwoFactorTokenFromEmail } from './generate-2fa-token-from-email';

export type Send2FATokenEmailOptions = {
  token: string;
  envelopeId: string;
};

export const send2FATokenEmail = async ({ token, envelopeId }: Send2FATokenEmailOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(eq(envelopes.id, envelopeId), eq(envelopes.type, EnvelopeType.DOCUMENT)),
    with: {
      recipients: {
        where: eq(recipients.token, token),
      },
      documentMeta: true,
      team: {
        columns: {
          name: true,
        },
        with: {
          teamEmail: true,
        },
      },
    },
  });

  if (!envelope || envelope.recipients.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Document not found',
    });
  }

  const [recipient] = envelope.recipients;

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Recipient not found',
    });
  }

  if (!isRecipientEmailValidForSending(recipient)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Recipient is missing email address',
    });
  }

  const twoFactorTokenToken = await generateTwoFactorTokenFromEmail({
    envelopeId,
    email: recipient.email,
  });

  const { branding, replyToEmail } = await getEmailContext({
    emailType: 'RECIPIENT',
    source: {
      type: 'team',
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const subject = 'Your two-factor authentication code';

  const template = createElement(AccessAuth2FAEmailTemplate, {
    documentTitle: envelope.title,
    userName: recipient.name,
    userEmail: recipient.email,
    code: twoFactorTokenToken,
    expiresInMinutes: TWO_FACTOR_EMAIL_EXPIRATION_MINUTES,
    assetBaseUrl: getAppUrl(),
  });

  // Send email outside any transaction to avoid holding a connection
  // open during network I/O.
  await sendMail({
    to: {
      address: recipient.email,
      name: recipient.name,
    },
    replyTo: replyToEmail,
    subject,
    react: template,
    branding,
  });

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_REQUESTED,
      envelopeId: envelope.id,
      data: {
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        recipientId: recipient.id,
        method: 'email',
      },
    }),
  );
};
