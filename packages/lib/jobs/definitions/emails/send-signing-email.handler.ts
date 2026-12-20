import { db } from '@graffiti/db';
import {
  DocumentSource,
  DocumentStatus,
  EnvelopeType,
  OrganisationType,
  RecipientRole,
  SendStatus,
} from '@graffiti/db/enums';
import { documentAuditLogs, envelopes, recipients, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import DocumentInviteEmailTemplate from '@graffiti/email/templates/document-invite';
import { isRecipientEmailValidForSending } from '@graffiti/lib/utils/recipients';
import { and, eq } from 'drizzle-orm';
import { createElement } from 'react';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { buildEnvelopeIdWhere } from '../_envelope-id-where';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { RECIPIENT_ROLE_TO_EMAIL_TYPE, RECIPIENT_ROLES_DESCRIPTION } from '../../../constants/recipient-roles';
import { buildEnvelopeEmailHeaders } from '../../../server-only/email/build-envelope-email-headers';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { assertOrganisationRatesAndLimits } from '../../../server-only/rate-limit/assert-organisation-rates-and-limits';
import { updateRecipientNextReminder } from '../../../server-only/recipient/update-recipient-next-reminder';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../../types/document-audit-logs';
import { extractDerivedDocumentEmailSettings } from '../../../types/document-email';
import { createDocumentAuditLogData } from '../../../utils/document-audit-logs';
import { unsafeBuildEnvelopeIdQuery } from '../../../utils/envelope';
import { renderCustomEmailTemplate } from '../../../utils/render-custom-email-template';
import { renderEmail } from '../../../utils/render-email';
import { shouldShowNewAccountWarning } from '../../../utils/sender-trust';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendSigningEmailJobDefinition } from './send-signing-email';

export const run = async ({ payload, io }: { payload: TSendSigningEmailJobDefinition; io: JobRunIO }) => {
  const { userId, documentId, recipientId, requestMetadata } = payload;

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
              type: 'documentId',
              id: documentId,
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
            disabled: true,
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
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'User not found' });
  }

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Envelope not found' });
  }

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Recipient not found' });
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

  const {
    branding,
    settings,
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

  // Don't send signing invitations if the organisation has email sending disabled or the owner is disabled (e.g. banned).
  if (envelope.user.disabled || emailsDisabled) {
    return;
  }

  // Every email that goes out is checked against what's sent now, even when the send that queued it
  // checked it already, since the recipient or the document can change in between.
  if (isRecipientEmailValidForSending(recipient)) {
    // Keyed by the address, so a retry reuses the result unless the address changed in between.
    const adminRuleResult = await io.runTask(`check-admin-rules-${recipient.email}`, async () => {
      const envelopeRecipients = await db.query.recipients.findMany({
        where: eq(recipients.envelopeId, envelope.id),
        columns: {
          email: true,
        },
      });

      const adminRuleEngine = new AdminRuleEngine();

      const result = await adminRuleEngine.run({
        trigger: 'EMAIL_SENT',
        envelope: {
          ...envelope,
          recipients: envelopeRecipients,
          team: {
            id: team.id,
            url: team.url,
            name: team.name,
            organisation: {
              id: organisationId,
              type: organisationType,
              name: organisationName,
              organisationClaim: claims,
            },
          },
        },
        sender: user,
        emailType: 'signing_request',
        recipients: [recipient],
      });

      return {
        isBlocked: result.isBlocked,
        hasDisabledEmails: result.hasDisabledEmails,
      };
    });

    // A rule that turns off the organisation's emails stops this email too, as if they were already off.
    if (adminRuleResult.isBlocked || adminRuleResult.hasDisabledEmails) {
      io.logger.info(`Signing email for recipient ${recipient.id} stopped by an admin rule`);

      return;
    }
  }

  const customEmail = envelope?.documentMeta;
  const isDirectTemplate = envelope.source === DocumentSource.TEMPLATE_DIRECT_LINK;

  const recipientEmailType = RECIPIENT_ROLE_TO_EMAIL_TYPE[recipient.role];

  const { email, name } = recipient;
  const selfSigner = email === user.email;

  const recipientActionVerb = RECIPIENT_ROLES_DESCRIPTION[recipient.role].actionVerb.toLowerCase();

  let emailMessage = customEmail?.message || '';
  let emailSubject = `Please ${recipientActionVerb} this document`;

  if (selfSigner) {
    emailMessage = `You have initiated the document ${`"${envelope.title}"`} that requires you to ${recipientActionVerb} it.`;
    emailSubject = `Please ${recipientActionVerb} your document`;
  }

  if (isDirectTemplate) {
    emailMessage = `A document was created by your direct template that requires you to ${recipientActionVerb} it.`;
    emailSubject = `Please ${recipientActionVerb} this document created by your direct template`;
  }

  if (organisationType === OrganisationType.ORGANISATION) {
    emailSubject = `${team.name} invited you to ${recipientActionVerb} a document`;
    emailMessage = customEmail?.message ?? '';

    if (!emailMessage) {
      const inviterName = user.name || '';

      emailMessage = settings.includeSenderDetails
        ? `${inviterName} on behalf of "${team.name}" has invited you to ${recipientActionVerb} the document "${envelope.title}".`
        : `${team.name} has invited you to ${recipientActionVerb} the document "${envelope.title}".`;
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

  const showNewAccountWarning =
    !selfSigner &&
    shouldShowNewAccountWarning({
      userCreatedAt: user.createdAt,
      organisationClaim: claims,
    });

  const template = createElement(DocumentInviteEmailTemplate, {
    documentName: envelope.title,
    inviterName: user.name || undefined,
    inviterEmail:
      organisationType === OrganisationType.ORGANISATION ? team?.teamEmail?.email || user.email : user.email,
    assetBaseUrl,
    signDocumentLink,
    customBody: renderCustomEmailTemplate(emailMessage, customEmailTemplate),
    role: recipient.role,
    selfSigner,
    organisationType,
    teamName: team?.name,
    teamEmail: team?.teamEmail?.email,
    includeSenderDetails: settings.includeSenderDetails,
    reportUrl,
    newAccountWarningSenderEmail: showNewAccountWarning ? user.email : undefined,
  });

  if (isRecipientEmailValidForSending(recipient)) {
    try {
      await assertOrganisationRatesAndLimits({
        organisationId,
        organisationClaim: claims,
        type: 'email',
        count: 1,
      });
    } catch {
      io.logger.warn({
        msg: 'Recipient signing email dropped: org rate limit exceeded',
        organisationId,
        recipientId: recipient.id,
        envelopeId: envelope.id,
      });

      // Job is consumed and NOT retried.
      return;
    }

    await io.runTask('send-signing-email', async () => {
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
        subject: renderCustomEmailTemplate(documentMeta?.subject || emailSubject, customEmailTemplate),
        html,
        text,
        headers: buildEnvelopeEmailHeaders({
          userId,
          envelopeId: envelope.id,
          teamId: envelope.teamId,
        }),
      });
    });
  }

  const sentAt = new Date();

  await io.runTask('update-recipient', async () => {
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
