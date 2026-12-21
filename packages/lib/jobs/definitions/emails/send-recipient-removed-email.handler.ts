import { db } from '@graffiti/db';
import { envelopes } from '@graffiti/db/schema';
import { RecipientRemovedFromDocumentTemplate } from '@graffiti/email/templates/recipient-removed-from-document';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';

import { sendMail } from '@graffiti/email/mailer';
import { getAppUrl } from '../../../constants/app';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { assertOrganisationRatesAndLimits } from '../../../server-only/rate-limit/assert-organisation-rates-and-limits';
import { extractDerivedDocumentEmailSettings } from '../../../types/document-email';
import { isRecipientEmailValidForSending } from '../../../utils/recipients';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendRecipientRemovedEmailJobDefinition } from './send-recipient-removed-email';

export const run = async ({ payload, io }: { payload: TSendRecipientRemovedEmailJobDefinition; io: JobRunIO }) => {
  const { envelopeId, recipientEmail, recipientName, inviterName } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
    },
  });

  // The envelope may have been deleted between the recipient removal and this
  // job running. Treat as a no-op so the job doesn't retry forever.
  if (!envelope || !recipientEmail || !isRecipientEmailValidForSending({ email: recipientEmail })) {
    return;
  }

  // Re-checked at send time (not just at enqueue) so the email honors the
  // document's current "recipient removed" setting.
  const isRecipientRemovedEmailEnabled = extractDerivedDocumentEmailSettings(envelope.documentMeta).recipientRemoved;

  if (!isRecipientRemovedEmailEnabled) {
    return;
  }

  const { branding, replyToEmail, organisationId, claims, emailsDisabled } = await getEmailContext({
    emailType: 'RECIPIENT',
    source: {
      type: 'team',
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Don't send the removal email if the organisation has email sending disabled.
  if (emailsDisabled) {
    return;
  }

  // Meter the removal email against the organisation email quota/stats.
  // Add/remove churn can be used to blast unsolicited removal emails outside
  // the email limits.
  try {
    await assertOrganisationRatesAndLimits({
      organisationId,
      organisationClaim: claims,
      type: 'email',
      count: 1,
    });
  } catch {
    io.logger.warn({
      msg: 'Recipient removed email dropped: org email limit exceeded',
      organisationId,
      envelopeId: envelope.id,
    });

    return;
  }

  const assetBaseUrl = getAppUrl() || 'http://localhost:3000';

  const template = createElement(RecipientRemovedFromDocumentTemplate, {
    documentName: envelope.title,
    inviterName: inviterName || undefined,
    assetBaseUrl,
  });

  await io.runTask('send-recipient-removed-email', async () => {
    await sendMail({
      to: {
        address: recipientEmail,
        name: recipientName,
      },
      replyTo: replyToEmail,
      subject: 'You have been removed from a document',
      react: template,
      branding,
    });
  });
};
