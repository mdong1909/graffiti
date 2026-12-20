import { db } from '@graffiti/db';
import { EnvelopeType, SendStatus, SigningStatus } from '@graffiti/db/enums';
import { recipients } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { mailer } from '@graffiti/email/mailer';
import DocumentRejectedEmail from '@graffiti/email/templates/document-rejected';
import DocumentRejectionConfirmedEmail from '@graffiti/email/templates/document-rejection-confirmed';
import { isRecipientEmailValidForSending } from '@graffiti/lib/utils/recipients';
import { and, eq } from 'drizzle-orm';
import { createElement } from 'react';
import { AppError, AppErrorCode } from '../../../errors/app-error';
import { buildEnvelopeIdWhere } from '../_envelope-id-where';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { GRAFFITI_INTERNAL_EMAIL } from '../../../constants/email';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { extractDerivedDocumentEmailSettings } from '../../../types/document-email';
import { unsafeBuildEnvelopeIdQuery } from '../../../utils/envelope';
import { renderEmail } from '../../../utils/render-email';
import { formatDocumentsPath } from '../../../utils/teams';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendSigningRejectionEmailsJobDefinition } from './send-rejection-emails';

export const run = async ({ payload, io }: { payload: TSendSigningRejectionEmailsJobDefinition; io: JobRunIO }) => {
  const { documentId, recipientId } = payload;

  const [envelope, recipient] = await Promise.all([
    db.query.envelopes.findFirst({
      where: buildEnvelopeIdWhere(
        unsafeBuildEnvelopeIdQuery(
          {
            type: 'documentId',
            id: documentId,
          },
          EnvelopeType.DOCUMENT,
        ),
      ),
      with: {
        user: {
          columns: {
            id: true,
            email: true,
            name: true,
            createdAt: true,
            twoFactorEnabled: true,
          },
        },
        documentMeta: true,
        recipients: {
          columns: {
            email: true,
          },
        },
        team: {
          columns: {
            id: true,
            name: true,
            url: true,
          },
          with: {
            teamEmail: true,
          },
        },
      },
    }),
    db.query.recipients.findFirst({
      where: and(eq(recipients.id, recipientId), eq(recipients.signingStatus, SigningStatus.REJECTED)),
    }),
  ]);

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Envelope not found' });
  }

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Recipient not found' });
  }

  const { user: documentOwner } = envelope;

  const isEmailEnabled = extractDerivedDocumentEmailSettings(envelope.documentMeta).recipientSigningRequest;

  if (!isEmailEnabled) {
    return;
  }

  const {
    branding,
    senderEmail,
    replyToEmail,
    organisationId,
    organisationType,
    organisationName,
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

  // Send confirmation email to the recipient who rejected.
  // Skipped when the organisation has email sending disabled, since this is sent on its behalf.
  // The owner notification below intentionally uses the internal Graffiti email, so it still sends.
  const shouldEmailRecipient = !emailsDisabled && isRecipientEmailValidForSending(recipient);

  // One check covers both emails, so a block stops them both.
  const adminRuleResult = await io.runTask('check-admin-rules', async () => {
    const adminRuleEngine = new AdminRuleEngine();

    const result = await adminRuleEngine.run({
      trigger: 'EMAIL_SENT',
      envelope: {
        ...envelope,
        team: {
          id: envelope.team.id,
          url: envelope.team.url,
          name: envelope.team.name,
          organisation: {
            id: organisationId,
            type: organisationType,
            name: organisationName,
            organisationClaim: claims,
          },
        },
      },
      sender: documentOwner,
      emailType: 'rejected',
      recipients: shouldEmailRecipient ? [recipient, documentOwner] : [documentOwner],
    });

    return {
      isBlocked: result.isBlocked,
      hasDisabledEmails: result.hasDisabledEmails,
    };
  });

  if (adminRuleResult.isBlocked) {
    io.logger.info(`Rejection emails for recipient ${recipient.id} blocked by an admin rule`);

    return;
  }

  // A rule that turns off the organisation's emails also stops the confirmation, as if they were
  // already off. The owner's notification still sends.
  if (shouldEmailRecipient && !adminRuleResult.hasDisabledEmails) {
    await io.runTask('send-rejection-confirmation-email', async () => {
      const recipientTemplate = createElement(DocumentRejectionConfirmedEmail, {
        recipientName: recipient.name,
        documentName: envelope.title,
        documentOwnerName: envelope.user.name || envelope.user.email,
        reason: recipient.rejectionReason || '',
        assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
      });

      const [html, text] = await Promise.all([
        renderEmail(recipientTemplate, { branding }),
        renderEmail(recipientTemplate, {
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
        subject: `Document "${envelope.title}" - Rejection Confirmed`,
        html,
        text,
      });
    });
  }

  // Send notification email to document owner
  await io.runTask('send-owner-notification-email', async () => {
    const ownerTemplate = createElement(DocumentRejectedEmail, {
      recipientName: recipient.name,
      documentName: envelope.title,
      documentUrl: `${NEXT_PUBLIC_WEBAPP_URL()}${formatDocumentsPath(envelope.team?.url)}/${envelope.id}`,
      rejectionReason: recipient.rejectionReason || '',
      assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    });

    const [html, text] = await Promise.all([
      renderEmail(ownerTemplate, { branding }),
      renderEmail(ownerTemplate, {
        branding,
        plainText: true,
      }),
    ]);

    await mailer.sendMail({
      to: {
        name: documentOwner.name || '',
        address: documentOwner.email,
      },
      from: GRAFFITI_INTERNAL_EMAIL, // Purposefully using internal email here.
      subject: `Document "${envelope.title}" - Rejected by ${recipient.name}`,
      html,
      text,
    });
  });

  await io.runTask('update-recipient', async () => {
    await db
      .update(recipients)
      .set({
        sendStatus: SendStatus.SENT,
      })
      .where(eq(recipients.id, recipient.id));
  });
};
