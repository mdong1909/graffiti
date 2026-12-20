import { db } from '@graffiti/db';
import {
  DocumentStatus,
  EnvelopeType,
  OrganisationType,
  RecipientRole,
  SendStatus,
  SigningStatus,
  WebhookTriggerEvents,
} from '@graffiti/db/enums';
import { documentAuditLogs, recipients as recipientsTable, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { DocumentInviteEmailTemplate } from '@graffiti/email/templates/document-invite';
import { resolveExpiresAt } from '@graffiti/lib/constants/envelope-expiration';
import { RECIPIENT_ROLE_TO_EMAIL_TYPE, RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { createDocumentAuditLogData } from '@graffiti/lib/utils/document-audit-logs';
import { renderCustomEmailTemplate } from '@graffiti/lib/utils/render-custom-email-template';
import { and, eq, inArray } from 'drizzle-orm';
import { createElement } from 'react';
import { NEXT_PUBLIC_WEBAPP_URL } from '../../constants/app';
import { extractDerivedDocumentEmailSettings } from '../../types/document-email';
import { mapEnvelopeToWebhookDocumentPayload, ZWebhookDocumentSchema } from '../../types/webhook-payload';
import { isDocumentCompleted } from '../../utils/document';
import type { EnvelopeIdOptions } from '../../utils/envelope';
import { isRecipientEmailValidForSending } from '../../utils/recipients';
import { renderEmail } from '../../utils/render-email';
import { shouldShowNewAccountWarning } from '../../utils/sender-trust';
import { buildEnvelopeEmailHeaders } from '../email/build-envelope-email-headers';
import { getEmailContext } from '../email/get-email-context';
import { getEnvelopeWhere } from '../envelope/get-envelope-by-id';
import { assertOrganisationRatesAndLimits } from '../rate-limit/assert-organisation-rates-and-limits';
import { updateRecipientNextReminder } from '../recipient/update-recipient-next-reminder';
import { assertUserNotDisabled } from '../user/assert-user-not-disabled';
import { triggerWebhook } from '../webhooks/trigger/trigger-webhook';

export type ResendDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  recipients: Array<number>;
  teamId: number;
  requestMetadata: ApiRequestMetadata;
};

export const resendDocument = async ({ id, userId, recipients, teamId, requestMetadata }: ResendDocumentOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
      disabled: true,
      createdAt: true,
      twoFactorEnabled: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found',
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
        },
        with: {
          teamEmail: true,
          organisation: {
            columns: {
              id: true,
              type: true,
              name: true,
            },
            with: {
              organisationClaim: {
                columns: {
                  recipientCount: true,
                  originalSubscriptionClaimId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!envelope) {
    throw new Error('Document not found');
  }

  if (envelope.recipients.length === 0) {
    throw new Error('Document has no recipients');
  }

  if (envelope.status === DocumentStatus.DRAFT) {
    throw new Error('Can not send draft document');
  }

  if (isDocumentCompleted(envelope.status)) {
    throw new Error('Can not send completed document');
  }

  // A recipientCount of 0 means unlimited recipients are allowed. Block resending
  // when the document has more recipients than the organisation is allowed to send
  // to, mirroring the check in `sendDocument`. This prevents bypassing the limit by
  // adding recipients to an already-sent document and then resending.
  const maximumRecipientCount = envelope.team.organisation.organisationClaim.recipientCount;

  if (maximumRecipientCount > 0 && envelope.recipients.length > maximumRecipientCount) {
    throw new AppError('RECIPIENT_LIMIT_EXCEEDED', {
      message: `You cannot send a document with more than ${maximumRecipientCount} recipients`,
      statusCode: 400,
    });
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
        emailType: 'RECIPIENT',
        source: {
          type: 'team',
          teamId: envelope.teamId,
        },
        meta: envelope.documentMeta,
      })
    : null;

  // Don't resend any emails if signing request emails are off or the organisation has email sending disabled.
  const shouldSendEmails = emailContext !== null && !user.disabled && !emailContext.emailsDisabled;

  // Recipients without an email address aren't emailed, so the "Email sent" rules leave them out.
  const validRecipients = recipientsToRemind.filter((recipient) => isRecipientEmailValidForSending(recipient));

  const adminRuleEngine = new AdminRuleEngine({
    requestMetadata: requestMetadata.requestMetadata,
    requestSource: requestMetadata.source,
  });

  // Rules run before anything is written, so a blocked resend leaves the signing links, the
  // reminder cycle and the email quota untouched.
  const adminRuleResult =
    shouldSendEmails && validRecipients.length > 0
      ? await adminRuleEngine.runAndAssert({
          trigger: 'EMAIL_SENT',
          envelope,
          sender: user,
          emailType: 'reminder',
          recipients: validRecipients,
        })
      : null;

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

  // A rule that turns off the organisation's emails stops these emails too, as if they were already off.
  if (!shouldSendEmails || adminRuleResult?.hasDisabledEmails) {
    return envelope;
  }

  const { branding, settings, organisationType, senderEmail, replyToEmail, organisationId, claims, emailTransport } =
    emailContext;

  // Assert that there is enough quota to send the emails.
  await assertOrganisationRatesAndLimits({
    organisationId,
    organisationClaim: claims,
    count: recipientsToRemind.length,
    type: 'email',
  });

  const isNewAccountSender = shouldShowNewAccountWarning({
    userCreatedAt: user.createdAt,
    organisationClaim: claims,
  });

  await Promise.all(
    recipientsToRemind.map(async (recipient) => {
      if (recipient.role === RecipientRole.CC || !isRecipientEmailValidForSending(recipient)) {
        return;
      }

      const recipientEmailType = RECIPIENT_ROLE_TO_EMAIL_TYPE[recipient.role];

      const { email, name } = recipient;
      const selfSigner = email === user.email;

      const recipientActionVerb = RECIPIENT_ROLES_DESCRIPTION[recipient.role].actionVerb.toLowerCase();

      let emailMessage = envelope.documentMeta.message || '';
      let emailSubject = `Reminder: Please ${recipientActionVerb} this document`;

      if (selfSigner) {
        emailMessage = `You have initiated the document ${`"${envelope.title}"`} that requires you to ${recipientActionVerb} it.`;
        emailSubject = `Reminder: Please ${recipientActionVerb} your document`;
      }

      if (organisationType === OrganisationType.ORGANISATION) {
        emailSubject = `Reminder: ${envelope.team.name} invited you to ${recipientActionVerb} a document`;

        if (!emailMessage) {
          const inviterName = user.name || user.email;

          emailMessage = settings.includeSenderDetails
            ? `${inviterName} on behalf of "${envelope.team.name}" has invited you to ${recipientActionVerb} the document "${envelope.title}".`
            : `${envelope.team.name} has invited you to ${recipientActionVerb} the document "${envelope.title}".`;
        }
      }

      const customEmailTemplate = {
        'signer.name': name,
        'signer.email': email,
        'document.name': envelope.title,
      };

      const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';
      const signDocumentLink = `${NEXT_PUBLIC_WEBAPP_URL()}/sign/${recipient.token}`;
      const reportUrl = `${NEXT_PUBLIC_WEBAPP_URL()}/report/${recipient.token}`;

      const template = createElement(DocumentInviteEmailTemplate, {
        documentName: envelope.title,
        inviterName: user.name || undefined,
        inviterEmail:
          organisationType === OrganisationType.ORGANISATION
            ? envelope.team?.teamEmail?.email || user.email
            : user.email,
        assetBaseUrl,
        signDocumentLink,
        customBody: renderCustomEmailTemplate(emailMessage, customEmailTemplate),
        role: recipient.role,
        selfSigner,
        organisationType,
        teamName: envelope.team?.name,
        includeSenderDetails: settings.includeSenderDetails,
        reportUrl,
        newAccountWarningSenderEmail: isNewAccountSender && !selfSigner ? user.email : undefined,
      });

      const [html, text] = await Promise.all([
        renderEmail(template, {
          branding,
        }),
        renderEmail(template, {
          branding,
          plainText: true,
        }),
      ]);

      // Send email outside any transaction to avoid holding a connection
      // open during network I/O.
      await emailTransport.sendMail({
        to: {
          address: email,
          name,
        },
        from: senderEmail,
        replyTo: replyToEmail,
        subject: envelope.documentMeta.subject
          ? renderCustomEmailTemplate(`Reminder: ${envelope.documentMeta.subject}`, customEmailTemplate)
          : emailSubject,
        html,
        text,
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
        .where(and(eq(recipientsTable.id, recipient.id), eq(recipientsTable.sendStatus, SendStatus.NOT_SENT)));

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
    event: WebhookTriggerEvents.DOCUMENT_REMINDER_SENT,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelope)),
    userId: envelope.userId,
    teamId: envelope.teamId,
  });

  return envelope;
};
