import { db } from '@graffiti/db';
import { recipients } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { getNextDictatableRecipient } from '../../utils/recipient-groups';

export const getNextPendingRecipient = async ({
  envelopeId,
  currentRecipientId,
}: {
  envelopeId: string;
  currentRecipientId: number;
}) => {
  const documentRecipients = await db.select().from(recipients).where(eq(recipients.envelopeId, envelopeId));

  const nextRecipient = getNextDictatableRecipient({ recipients: documentRecipients, currentRecipientId });

  if (!nextRecipient) {
    return null;
  }

  return {
    ...nextRecipient,
    token: '',
  };
};
