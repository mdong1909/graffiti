import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';
import { and, eq, exists } from 'drizzle-orm';

import { mapDocumentIdToSecondaryId } from '../../utils/envelope';
import { getNextDictatableRecipient } from '../../utils/recipient-groups';

export const getNextPendingRecipient = async ({
  documentId,
  currentRecipientId,
}: {
  documentId: number;
  currentRecipientId: number;
}) => {
  const documentRecipients = await db
    .select()
    .from(recipients)
    .where(
      exists(
        db
          .select({ id: envelopes.id })
          .from(envelopes)
          .where(
            and(
              eq(envelopes.id, recipients.envelopeId),
              eq(envelopes.type, EnvelopeType.DOCUMENT),
              eq(envelopes.secondaryId, mapDocumentIdToSecondaryId(documentId)),
            ),
          ),
      ),
    );

  const nextRecipient = getNextDictatableRecipient({ recipients: documentRecipients, currentRecipientId });

  if (!nextRecipient) {
    return null;
  }

  return {
    ...nextRecipient,
    token: '',
  };
};
