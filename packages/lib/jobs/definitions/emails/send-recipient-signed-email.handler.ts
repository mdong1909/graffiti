import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { recipients } from '@graffiti/db/schema';
import { DocumentRecipientSignedEmailTemplate } from '@graffiti/email/templates/document-recipient-signed';
import { and, eq, exists } from 'drizzle-orm';
import { createElement } from 'react';
import { buildEnvelopeIdWhere } from '../_envelope-id-where';

import { NEXT_PUBLIC_WEBAPP_URL } from '../../../constants/app';
import { getEmailContext } from '../../../server-only/email/get-email-context';
import { extractDerivedDocumentEmailSettings } from '../../../types/document-email';
import { unsafeBuildEnvelopeIdQuery } from '../../../utils/envelope';
import { isRecipientEmailValidForSending } from '../../../utils/recipients';
import { renderEmail } from '../../../utils/render-email';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSendRecipientSignedEmailJobDefinition } from './send-recipient-signed-email';

export const run = async ({ payload, io }: { payload: TSendRecipientSignedEmailJobDefinition; io: JobRunIO }) => {
  const { documentId, recipientId } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: (envelope) =>
      and(
        buildEnvelopeIdWhere(
          unsafeBuildEnvelopeIdQuery(
            {
              type: 'documentId',
              id: documentId,
            },
            EnvelopeType.DOCUMENT,
          ),
        ),
        exists(
          db
            .select({ id: recipients.id })
            .from(recipients)
            .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.id, recipientId))),
        ),
      ),
    with: {
      recipients: {
        where: eq(recipients.id, recipientId),
      },
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new Error('Document not found');
  }

  if (envelope.recipients.length === 0) {
    throw new Error('Document has no recipients');
  }

  const isRecipientSignedEmailEnabled = extractDerivedDocumentEmailSettings(envelope.documentMeta).recipientSigned;

  if (!isRecipientSignedEmailEnabled) {
    return;
  }

  const [recipient] = envelope.recipients;
  const { email: recipientEmail, name: recipientName } = recipient;
  const { user: owner } = envelope;

  const recipientReference = recipientName || recipientEmail;

  // Don't send notification if the owner is the one who signed.
  if (owner.email === recipientEmail || !isRecipientEmailValidForSending(recipient)) {
    return;
  }

  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'team',
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const assetBaseUrl = NEXT_PUBLIC_WEBAPP_URL() || 'http://localhost:3000';

  const template = createElement(DocumentRecipientSignedEmailTemplate, {
    documentName: envelope.title,
    recipientName,
    recipientEmail,
    assetBaseUrl,
  });

  await io.runTask('send-recipient-signed-email', async () => {
    const [html, text] = await Promise.all([
      renderEmail(template, { branding }),
      renderEmail(template, {
        branding,
        plainText: true,
      }),
    ]);

    await emailTransport.sendMail({
      to: {
        name: owner.name ?? '',
        address: owner.email,
      },
      from: senderEmail,
      subject: `${recipientReference} has signed "${envelope.title}"`,
      html,
      text,
    });
  });
};
