import { sendMail } from "@graffiti/email/mailer";
import { DocumentInviteEmailTemplate } from "@graffiti/email/templates/document-invite";
import { buildEnvelopeEmailHeaders } from "@graffiti/server/email/build-envelope-email-headers.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { resolveExpiresAt } from "@graffiti/shared/constants/envelope-expiration.ts";
import {
  RECIPIENT_ROLE_TO_EMAIL_TYPE,
  RECIPIENT_ROLES_DESCRIPTION,
} from "@graffiti/shared/constants/recipient-roles.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentStatus,
  EnvelopeType,
  TeamType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { renderCustomEmailTemplate } from "@graffiti/shared/utils/render-custom-email-template.ts";
import { and, eq, inArray } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../db/client";
import { documentAuditLogs, recipients as recipientsTable, users } from "../../../db/schema/index";
import { getEmailContext } from "../email/get-email-context";
import { getEnvelopeWhere } from "../envelope/get-envelope-by-id";
import { updateRecipientNextReminder } from "../recipient/update-recipient-next-reminder";
import { recordTeamUsage } from "../team/record-team-usage";
import { assertUserNotDisabled } from "../user/assert-user-not-disabled";
import { triggerWebhook } from "../webhooks/trigger/trigger-webhook";

export type ResendDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  recipients: Array<number>;
  teamId: number;
  requestMetadata: ApiRequestMetadata;
};

export const resendDocument = async ({
  id,
  userId,
  recipients,
  teamId,
  requestMetadata,
}: ResendDocumentOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
      banned: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  // Refuse to resend on behalf of a disabled account. Guards
  // document.redistribute / envelope.redistribute and the API v1 equivalent.
  assertUserNotDisabled(user);

  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      recipients: true,
      documentMeta: true,
      team: {
        columns: {
          id: true,
          url: true,
          name: true,
          type: true,
        },
        with: {
          teamEmail: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new Error("Document not found");
  }

  if (envelope.recipients.length === 0) {
    throw new Error("Document has no recipients");
  }

  if (envelope.status === DocumentStatus.DRAFT) {
    throw new Error("Can not send draft document");
  }

  if (isDocumentCompleted(envelope.status)) {
    throw new Error("Can not send completed document");
  }

  const expiresAt = resolveExpiresAt(envelope.documentMeta?.envelopeExpirationPeriod ?? null);

  const recipientsToRemind = envelope.recipients.filter(
    (recipient) =>
      recipients.includes(recipient.id) &&
      recipient.signingStatus === SigningStatus.NOT_SIGNED &&
      recipient.role !== RecipientRole.CC,
  );

  const isRecipientSigningRequestEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).recipientSigningRequest;

  const emailContext = isRecipientSigningRequestEmailEnabled
    ? await getEmailContext({
        emailType: "RECIPIENT",
        source: {
          type: "team",
          teamId: envelope.teamId,
        },
        meta: envelope.documentMeta,
      })
    : null;

  // Don't resend any emails if signing request emails are off or the team has email sending disabled.
  const shouldSendEmails = emailContext !== null && !user.banned && !emailContext.emailsDisabled;

  if (expiresAt && recipientsToRemind.length > 0) {
    await db
      .update(recipientsTable)
      .set({
        expiresAt,
        expirationNotifiedAt: null,
      })
      .where(
        inArray(
          recipientsTable.id,
          recipientsToRemind.map((r) => r.id),
        ),
      );
  }

  // A manual resend restarts the reminder cycle from scratch, mirroring the
  // initial send, so a recipient that hit the threshold can be reminded again.
  const resentAt = new Date();

  await Promise.all(
    recipientsToRemind.map((recipient) =>
      updateRecipientNextReminder({
        recipientId: recipient.id,
        envelopeId: envelope.id,
        sentAt: resentAt,
        lastReminderSentAt: null,
        resetReminderCount: true,
      }),
    ),
  );

  if (!shouldSendEmails) {
    return envelope;
  }

  const { settings, teamType, replyToEmail } = emailContext;

  await recordTeamUsage({
    teamId: envelope.teamId,
    count: recipientsToRemind.length,
    type: "email",
  });

  await Promise.all(
    recipientsToRemind.map(async (recipient) => {
      if (recipient.role === RecipientRole.CC || !isRecipientEmailValidForSending(recipient)) {
        return;
      }

      const recipientEmailType = RECIPIENT_ROLE_TO_EMAIL_TYPE[recipient.role];

      const { email, name } = recipient;
      const selfSigner = email === user.email;

      const recipientActionVerb =
        RECIPIENT_ROLES_DESCRIPTION[recipient.role].actionVerb.toLowerCase();

      let emailMessage = envelope.documentMeta.message || "";
      let emailSubject = `Reminder: Please ${recipientActionVerb} this document`;

      if (selfSigner) {
        emailMessage = `You have initiated the document ${`"${envelope.title}"`} that requires you to ${recipientActionVerb} it.`;
        emailSubject = `Reminder: Please ${recipientActionVerb} your document`;
      }

      if (teamType === TeamType.TEAM) {
        emailSubject = `Reminder: ${envelope.team.name} invited you to ${recipientActionVerb} a document`;

        if (!emailMessage) {
          const inviterName = user.name || user.email;

          emailMessage = settings.includeSenderDetails
            ? `${inviterName} on behalf of "${envelope.team.name}" has invited you to ${recipientActionVerb} the document "${envelope.title}".`
            : `${envelope.team.name} has invited you to ${recipientActionVerb} the document "${envelope.title}".`;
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
        inviterEmail:
          teamType === TeamType.TEAM ? envelope.team?.teamEmail?.email || user.email : user.email,
        assetBaseUrl,
        signDocumentLink,
        customBody: renderCustomEmailTemplate(emailMessage, customEmailTemplate),
        role: recipient.role,
        selfSigner,
        teamType,
        teamName: envelope.team?.name,
        includeSenderDetails: settings.includeSenderDetails,
        reportUrl,
      });

      // Send email outside any transaction to avoid holding a connection
      // open during network I/O.
      await sendMail({
        to: {
          address: email,
          name,
        },
        replyTo: replyToEmail,
        subject: envelope.documentMeta.subject
          ? renderCustomEmailTemplate(
              `Reminder: ${envelope.documentMeta.subject}`,
              customEmailTemplate,
            )
          : emailSubject,
        react: template,
        headers: buildEnvelopeEmailHeaders({
          userId: envelope.userId,
          envelopeId: envelope.id,
          teamId: envelope.teamId,
        }),
      });

      // Mark the recipient as sent if they were not already sent.
      await db
        .update(recipientsTable)
        .set({
          sendStatus: SendStatus.SENT,
          sentAt: new Date(),
        })
        .where(
          and(
            eq(recipientsTable.id, recipient.id),
            eq(recipientsTable.sendStatus, SendStatus.NOT_SENT),
          ),
        );

      await db.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
          envelopeId: envelope.id,
          metadata: requestMetadata,
          data: {
            emailType: recipientEmailType,
            recipientEmail: recipient.email,
            recipientName: recipient.name,
            recipientRole: recipient.role,
            recipientId: recipient.id,
            isResending: true,
          },
        }),
      );
    }),
  );

  await triggerWebhook({
    event: WEBHOOK_EVENT_TYPE.DOCUMENT_REMINDER_SENT,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelope)),
    userId: envelope.userId,
    teamId: envelope.teamId,
  });

  return envelope;
};
