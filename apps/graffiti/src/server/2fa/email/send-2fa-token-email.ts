import { sendMail } from "@graffiti/email/mailer";
import { AccessAuth2FAEmailTemplate } from "@graffiti/email/templates/access-auth-2fa";
import { TWO_FACTOR_EMAIL_EXPIRATION_MINUTES } from "@graffiti/server/2fa/email/constants.ts";
import { generateTwoFactorTokenFromEmail } from "@graffiti/server/2fa/email/generate-2fa-token-from-email.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, recipients } from "../../../../db/schema/index";
import { getEmailContext } from "../../email/get-email-context";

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
      message: "Document not found",
    });
  }

  const [recipient] = envelope.recipients;

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Recipient not found",
    });
  }

  if (!isRecipientEmailValidForSending(recipient)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Recipient is missing email address",
    });
  }

  const twoFactorTokenToken = await generateTwoFactorTokenFromEmail({
    envelopeId,
    email: recipient.email,
  });

  const { replyToEmail } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const subject = "Your two-factor authentication code";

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
  });

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_ACCESS_AUTH_2FA_REQUESTED,
      envelopeId: envelope.id,
      data: {
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        recipientId: recipient.id,
        method: "email",
      },
    }),
  );
};
