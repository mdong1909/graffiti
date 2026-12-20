import { db } from '@graffiti/db';
import {
  DocumentDistributionMethod,
  DocumentStatus,
  OrganisationType,
  RecipientRole,
  SendStatus,
  SigningStatus,
  WebhookTriggerEvents,
} from '@graffiti/db/enums';
import { documentAuditLogs, envelopes, recipients } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import DocumentReminderEmailTemplate from '@graffiti/email/templates/document-reminder';
import { and, eq, exists, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { createElement } from 'react';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { RECIPIENT_ROLES_DESCRIPTION } from '../../../constants/recipient-roles';
import { buildEnvelopeEmailHeaders } from '../../../server-only/email/build-envelope-email-headers';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { assertOrganisationRatesAndLimits } from '../../../server-only/rate-limit/assert-organisation-rates-and-limits';
import { updateRecipientNextReminder } from '../../../server-only/recipient/update-recipient-next-reminder';
import { triggerWebhook } from '../../../server-only/webhooks/trigger/trigger-webhook';
import { DOCUMENT_AUDIT_LOG_TYPE, DOCUMENT_EMAIL_TYPE } from '../../../types/document-audit-logs';
import { extractDerivedDocumentEmailSettings } from '../../../types/document-email';
import { mapEnvelopeToWebhookDocumentPayload, ZWebhookDocumentSchema } from '../../../types/webhook-payload';
import { createDocumentAuditLogData } from '../../../utils/document-audit-logs';
import { renderCustomEmailTemplate } from '../../../utils/render-custom-email-template';
import { renderEmail } from '../../../utils/render-email';
import { shouldShowNewAccountWarning } from '../../../utils/sender-trust';
import type { JobRunIO } from '../../client/_internal/job';
import type { TProcessSigningReminderJobDefinition } from './process-signing-reminder';

export const run = async ({ payload, io }: { payload: TProcessSigningReminderJobDefinition; io: JobRunIO }) => {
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
              disabled: true,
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

  const {
    branding,
    organisationType,
    organisationName,
    senderEmail,
    replyToEmail,
    organisationId,
    claims,
    emailsDisabled,
    emailTransport,
  } = await getEmailContext({
    emailType: 'RECIPIENT',
    source: {
      type: 'team',
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Don't send reminders if the owner is disabled (e.g. banned) or the organisation
  // has email sending disabled.
  if (envelope.user.disabled || emailsDisabled) {
    io.logger.info(`Envelope ${envelope.id} skipping reminder: owner disabled or organisation emails disabled`);
    return;
  }

  // Reminders go through the "Email sent" rules, like a manual resend, built from what's already
  // loaded so they cost no extra query. A blocked reminder ends the recipient's automatic reminders:
  // the claim above cleared `nextReminderAt`, and returning here keeps it cleared. So does a rule that
  // turns off the organisation's emails, as if they were already off.
  const adminRuleEngine = new AdminRuleEngine();

  const { isBlocked, hasDisabledEmails } = await adminRuleEngine.run({
    trigger: 'EMAIL_SENT',
    envelope: {
      ...envelope,
      team: {
        ...envelope.team,
        organisation: {
          id: organisationId,
          type: organisationType,
          name: organisationName,
          organisationClaim: claims,
        },
      },
    },
    sender: envelope.user,
    emailType: 'reminder',
    recipients: [recipient],
  });

  if (isBlocked || hasDisabledEmails) {
    io.logger.info(`Envelope ${envelope.id} ending reminders for recipient ${recipient.id}: stopped by an admin rule`);
    return;
  }

  const recipientActionVerb = RECIPIENT_ROLES_DESCRIPTION[recipient.role].actionVerb.toLowerCase();

  let emailSubject = `Reminder: Please ${recipientActionVerb} the document "${envelope.title}"`;

  if (organisationType === OrganisationType.ORGANISATION) {
    emailSubject = `Reminder: ${envelope.team.name} invited you to ${recipientActionVerb} a document`;
  }

  const customEmailTemplate = {
    'signer.name': recipient.name,
    'signer.email': recipient.email,
    'document.name': envelope.title,
  };

  if (envelope.documentMeta.subject) {
    emailSubject = renderCustomEmailTemplate(`Reminder: ${envelope.documentMeta.subject}`, customEmailTemplate);
  }

  const emailMessage = envelope.documentMeta.message
    ? renderCustomEmailTemplate(envelope.documentMeta.message, customEmailTemplate)
    : undefined;

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
  const signDocumentLink = `${NEXT_PUBLIC_WEBAPP_URL()}/sign/${recipient.token}`;
  const reportUrl = `${NEXT_PUBLIC_WEBAPP_URL()}/report/${recipient.token}`;

  // Meter reminder emails against the organisation email quota/stats. Reminders
  // are unsolicited (the recipient didn't opt in to them) and can recur, so they
  // must be bounded by the same org limits as other outbound emails.
  const isRateLimited = await assertOrganisationRatesAndLimits({
    organisationId,
    organisationClaim: claims,
    type: 'email',
    count: 1,
  })
    .then(() => false)
    .catch((error: unknown) => {
      io.logger.warn({
        msg: 'Signing reminder dropped: org email limit exceeded',
        organisationId,
        recipientId: recipient.id,
        envelopeId: envelope.id,
      });

      return true;
    });

  if (!isRateLimited) {
    io.logger.info(
      `Sending signing reminder for envelope ${envelope.id} to recipient ${recipient.id} (${recipient.email})`,
    );

    const showNewAccountWarning =
      recipient.email !== envelope.user.email &&
      shouldShowNewAccountWarning({
        userCreatedAt: envelope.user.createdAt,
        organisationClaim: claims,
      });

    const template = createElement(DocumentReminderEmailTemplate, {
      recipientName: recipient.name,
      documentName: envelope.title,
      assetBaseUrl,
      signDocumentLink,
      customBody: emailMessage,
      role: recipient.role,
      reportUrl,
      newAccountWarningSenderEmail: showNewAccountWarning ? envelope.user.email : undefined,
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
        name: recipient.name,
        address: recipient.email,
      },
      from: senderEmail,
      replyTo: replyToEmail,
      subject: emailSubject,
      html,
      text,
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
      event: WebhookTriggerEvents.DOCUMENT_REMINDER_SENT,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelope)),
      userId: envelope.userId,
      teamId: envelope.teamId,
    });
  }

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
