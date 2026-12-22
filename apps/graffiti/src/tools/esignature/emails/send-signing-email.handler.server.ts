import { sendMail } from "@graffiti/email/mailer";
import { DocumentInviteEmailTemplate } from "@graffiti/email/templates/document-invite";
import { buildEnvelopeEmailHeaders } from "@graffiti/server/email/build-envelope-email-headers.ts";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import {
  RECIPIENT_ROLE_TO_EMAIL_TYPE,
  RECIPIENT_ROLES_DESCRIPTION,
} from "@graffiti/shared/constants/recipient-roles.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentSource,
  DocumentStatus,
  EnvelopeType,
  TeamType,
  RecipientRole,
  SendStatus,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { renderCustomEmailTemplate } from "@graffiti/shared/utils/render-custom-email-template.ts";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopes, recipients, users } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import { updateRecipientNextReminder } from "../documents/update-recipient-next-reminder.server";
import { buildEnvelopeIdWhere } from "./envelope-id-where.server";
import type { TSendSigningEmailJobDefinition } from "./send-signing-email.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendSigningEmailJobDefinition;
  io: JobRunIO;
}) => {
  const { userId, envelopeId, recipientId, requestMetadata } = payload;

  const [user, envelope, recipient] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        twoFactorEnabled: true,
      },
    }),
    db.query.envelopes.findFirst({
      where: and(
        buildEnvelopeIdWhere(
          unsafeBuildEnvelopeIdQuery(
            {
              type: "envelopeId",
              id: envelopeId,
            },
            EnvelopeType.DOCUMENT,
          ),
        ),
        eq(envelopes.status, DocumentStatus.PENDING),
      ),
      with: {
        documentMeta: true,
        user: {
          columns: {
            banned: true,
          },
        },
        team: {
          columns: {
            id: true,
            url: true,
            name: true,
          },
          with: {
            teamEmail: true,
          },
        },
      },
    }),
    db.query.recipients.findFirst({
      where: eq(recipients.id, recipientId),
    }),
  ]);

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "User not found" });
  }

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Envelope not found" });
  }

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Recipient not found" });
  }

  const { documentMeta, team } = envelope;

  if (recipient.role === RecipientRole.CC) {
    return;
  }

  const isRecipientSigningRequestEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).recipientSigningRequest;

  if (!isRecipientSigningRequestEmailEnabled) {
    return;
  }

  const { settings, teamType, replyToEmail, teamId, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Don't send signing invitations if the team has email sending disabled or the owner is disabled (e.g. banned).
  if (envelope.user.banned || emailsDisabled) {
    return;
  }

  const customEmail = envelope?.documentMeta;
  const isDirectTemplate = envelope.source === DocumentSource.TEMPLATE_DIRECT_LINK;

  const recipientEmailType = RECIPIENT_ROLE_TO_EMAIL_TYPE[recipient.role];

  const { email, name } = recipient;
  const selfSigner = email === user.email;

  const recipientActionVerb = RECIPIENT_ROLES_DESCRIPTION[recipient.role].actionVerb.toLowerCase();

  let emailMessage = customEmail?.message || "";
  let emailSubject = `Please ${recipientActionVerb} this document`;

  if (selfSigner) {
    emailMessage = `You have initiated the document ${`"${envelope.title}"`} that requires you to ${recipientActionVerb} it.`;
    emailSubject = `Please ${recipientActionVerb} your document`;
  }

  if (isDirectTemplate) {
    emailMessage = `A document was created by your direct template that requires you to ${recipientActionVerb} it.`;
    emailSubject = `Please ${recipientActionVerb} this document created by your direct template`;
  }

  if (teamType === TeamType.TEAM) {
    emailSubject = `${team.name} invited you to ${recipientActionVerb} a document`;
    emailMessage = customEmail?.message ?? "";

    if (!emailMessage) {
      const inviterName = user.name || "";

      emailMessage = settings.includeSenderDetails
        ? `${inviterName} on behalf of "${team.name}" has invited you to ${recipientActionVerb} the document "${envelope.title}".`
        : `${team.name} has invited you to ${recipientActionVerb} the document "${envelope.title}".`;
    }
  }

  const customEmailTemplate = {
    "signer.name": name,
    "signer.email": email,
    "document.name": envelope.title,
  };

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";
  const signDocumentLink = `${getAppUrl()}/sign/${recipient.token}`;
  const reportUrl = `${getAppUrl()}/report/${recipient.token}`;

  const template = createElement(DocumentInviteEmailTemplate, {
    documentName: envelope.title,
    inviterName: user.name || undefined,
    inviterEmail: teamType === TeamType.TEAM ? team?.teamEmail?.email || user.email : user.email,
    assetBaseUrl,
    signDocumentLink,
    customBody: renderCustomEmailTemplate(emailMessage, customEmailTemplate),
    role: recipient.role,
    selfSigner,
    teamType,
    teamName: team?.name,
    teamEmail: team?.teamEmail?.email,
    includeSenderDetails: settings.includeSenderDetails,
    reportUrl,
  });

  if (isRecipientEmailValidForSending(recipient)) {
    await recordTeamUsage({
      teamId,
      type: "email",
      count: 1,
    });

    await io.runTask("send-signing-email", async () => {
      await sendMail({
        to: {
          name: recipient.name,
          address: recipient.email,
        },
        replyTo: replyToEmail,
        subject: renderCustomEmailTemplate(
          documentMeta?.subject || emailSubject,
          customEmailTemplate,
        ),
        react: template,
        headers: buildEnvelopeEmailHeaders({
          userId,
          envelopeId: envelope.id,
          teamId: envelope.teamId,
        }),
      });
    });
  }

  const sentAt = new Date();

  await io.runTask("update-recipient", async () => {
    await db
      .update(recipients)
      .set({
        sendStatus: SendStatus.SENT,
        sentAt,
      })
      .where(eq(recipients.id, recipient.id));
  });

  // Compute the first reminder time based on the envelope's effective settings.
  await updateRecipientNextReminder({
    recipientId: recipient.id,
    envelopeId: envelope.id,
    sentAt,
    lastReminderSentAt: null,
  });

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
      envelopeId: envelope.id,
      user,
      requestMetadata,
      data: {
        emailType: recipientEmailType,
        recipientId: recipient.id,
        recipientName: recipient.name,
        recipientEmail: recipient.email,
        recipientRole: recipient.role,
        isResending: false,
      },
    }),
  );
};
