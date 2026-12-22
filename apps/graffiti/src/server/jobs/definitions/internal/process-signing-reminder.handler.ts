import { sendMail } from "@graffiti/email/mailer";
import { DocumentReminderEmailTemplate } from "@graffiti/email/templates/document-reminder";
import { buildEnvelopeEmailHeaders } from "@graffiti/server/email/build-envelope-email-headers.ts";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import {
  DocumentDistributionMethod,
  DocumentStatus,
  TeamType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import {
  DOCUMENT_AUDIT_LOG_TYPE,
  DOCUMENT_EMAIL_TYPE,
} from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { renderCustomEmailTemplate } from "@graffiti/shared/utils/render-custom-email-template.ts";
import { and, eq, exists, gt, isNull, ne, or, sql } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../../db/client";
import { documentAuditLogs, envelopes, recipients } from "../../../../../db/schema/index";
import { getEmailContext } from "../../../email/get-email-context";
import { updateRecipientNextReminder } from "../../../recipient/update-recipient-next-reminder";
import { recordTeamUsage } from "../../../team/record-team-usage";
import { triggerWebhook } from "../../../webhooks/trigger/trigger-webhook";
import type { TProcessSigningReminderJobDefinition } from "./process-signing-reminder";

export const run = async ({
  payload,
  io,
}: {
  payload: TProcessSigningReminderJobDefinition;
  io: JobRunIO;
}) => {
  const { recipientId } = payload;
  const now = new Date();

  // Atomically claim this reminder by setting lastReminderSentAt and clearing
  // nextReminderAt so no other sweep picks it up. The expiration filter
  // guards against races where the expiration sweep hasn't yet flagged
  // a recipient whose deadline has already passed.
  const claimedRecipients = await db
    .update(recipients)
    .set({
      lastReminderSentAt: now,
      nextReminderAt: null,
      reminderCount: sql`${recipients.reminderCount} + 1`,
    })
    .where(
      and(
        eq(recipients.id, recipientId),
        eq(recipients.signingStatus, SigningStatus.NOT_SIGNED),
        eq(recipients.sendStatus, SendStatus.SENT),
        ne(recipients.role, RecipientRole.CC),
        or(isNull(recipients.expiresAt), gt(recipients.expiresAt, now)),
        exists(
          db
            .select({ one: sql`1` })
            .from(envelopes)
            .where(
              and(
                eq(envelopes.id, recipients.envelopeId),
                eq(envelopes.status, DocumentStatus.PENDING),
                isNull(envelopes.deletedAt),
              ),
            ),
        ),
      ),
    )
    .returning({ id: recipients.id });

  if (claimedRecipients.length === 0) {
    io.logger.info(`Recipient ${recipientId} no longer eligible for reminder, skipping`);
    return;
  }

  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, recipientId),
    with: {
      envelope: {
        with: {
          documentMeta: true,
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
              createdAt: true,
              twoFactorEnabled: true,
              banned: true,
            },
          },
          recipients: true,
          team: {
            columns: {
              id: true,
              url: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!recipient) {
    io.logger.warn(`Recipient ${recipientId} not found`);
    return;
  }

  const { envelope } = recipient;

  if (!envelope.documentMeta) {
    io.logger.warn(`Envelope ${envelope.id} missing documentMeta`);
    return;
  }

  // Skip if distribution method is NONE (manual link sharing, no emails).
  if (envelope.documentMeta.distributionMethod === DocumentDistributionMethod.NONE) {
    io.logger.info(`Envelope ${envelope.id} uses manual distribution, skipping email reminder`);
    return;
  }

  if (!extractDerivedDocumentEmailSettings(envelope.documentMeta).recipientSigningRequest) {
    io.logger.info(`Envelope ${envelope.id} has email signing requests disabled, skipping`);
    return;
  }

  const { teamType, replyToEmail, teamId, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Don't send reminders if the owner is disabled (e.g. banned) or the team
  // has email sending disabled.
  if (envelope.user.banned || emailsDisabled) {
    io.logger.info(
      `Envelope ${envelope.id} skipping reminder: owner disabled or team emails disabled`,
    );
    return;
  }

  const recipientActionVerb = RECIPIENT_ROLES_DESCRIPTION[recipient.role].actionVerb.toLowerCase();

  let emailSubject = `Reminder: Please ${recipientActionVerb} the document "${envelope.title}"`;

  if (teamType === TeamType.TEAM) {
    emailSubject = `Reminder: ${envelope.team.name} invited you to ${recipientActionVerb} a document`;
  }

  const customEmailTemplate = {
    "signer.name": recipient.name,
    "signer.email": recipient.email,
    "document.name": envelope.title,
  };

  if (envelope.documentMeta.subject) {
    emailSubject = renderCustomEmailTemplate(
      `Reminder: ${envelope.documentMeta.subject}`,
      customEmailTemplate,
    );
  }

  const emailMessage = envelope.documentMeta.message
    ? renderCustomEmailTemplate(envelope.documentMeta.message, customEmailTemplate)
    : undefined;

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";
  const signDocumentLink = `${getAppUrl()}/sign/${recipient.token}`;
  const reportUrl = `${getAppUrl()}/report/${recipient.token}`;

  await recordTeamUsage({
    teamId,
    type: "email",
    count: 1,
  });

  io.logger.info(
    `Sending signing reminder for envelope ${envelope.id} to recipient ${recipient.id} (${recipient.email})`,
  );

  const template = createElement(DocumentReminderEmailTemplate, {
    recipientName: recipient.name,
    documentName: envelope.title,
    assetBaseUrl,
    signDocumentLink,
    customBody: emailMessage,
    role: recipient.role,
    reportUrl,
  });

  await sendMail({
    to: {
      name: recipient.name,
      address: recipient.email,
    },
    replyTo: replyToEmail,
    subject: emailSubject,
    react: template,
    headers: buildEnvelopeEmailHeaders({
      userId: envelope.userId,
      envelopeId: envelope.id,
      teamId: envelope.teamId,
    }),
  });

  await db.insert(documentAuditLogs).values(
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
      envelopeId: envelope.id,
      data: {
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        recipientId: recipient.id,
        recipientRole: recipient.role,
        emailType: DOCUMENT_EMAIL_TYPE.REMINDER,
        isResending: false,
      },
    }),
  );

  await triggerWebhook({
    event: WEBHOOK_EVENT_TYPE.DOCUMENT_REMINDER_SENT,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelope)),
    userId: envelope.userId,
    teamId: envelope.teamId,
  });

  // reminderCount was incremented in the atomic claim above, so the value read
  // here includes the reminder we just sent and gates the next one.
  if (recipient.sentAt) {
    await updateRecipientNextReminder({
      recipientId: recipient.id,
      envelopeId: envelope.id,
      sentAt: recipient.sentAt,
      lastReminderSentAt: now,
      reminderCount: recipient.reminderCount,
    });
  }
};
