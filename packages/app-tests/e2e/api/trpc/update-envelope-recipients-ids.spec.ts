import { FieldType, RecipientRole } from '@graffiti/db/enums';
import { prisma } from '@graffiti/prisma';
import { seedTestEmail } from '@graffiti/prisma/seed/users';
import { expect, test } from '@playwright/test';

import { apiMutateRaw, apiSeedDraftDocument } from '../../fixtures/api-seeds';

test('rejects a recipient listed twice without changing it', async () => {
  const { envelope, api } = await apiSeedDraftDocument({
    recipients: [{ email: seedTestEmail(), name: 'Signer' }],
    fieldsPerRecipient: [[{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 20, height: 5 }]],
  });

  const [recipient] = envelope.recipients;

  // Each entry is checked against the stored recipient and then written in turn. The first would
  // delete the signature field, which a CC cannot have, and the second would store a signer
  // who then has none.
  const response = await apiMutateRaw(api, 'envelope.recipient.set', {
    envelopeId: envelope.id,
    envelopeType: 'DOCUMENT',
    recipients: [
      { id: recipient.id, email: recipient.email, name: recipient.name, role: RecipientRole.CC },
      { id: recipient.id, email: recipient.email, name: recipient.name, role: RecipientRole.SIGNER },
    ],
  });

  expect(response.status()).toBe(400);

  const storedRecipient = await prisma.recipient.findUniqueOrThrow({
    where: {
      id: recipient.id,
    },
    include: {
      fields: true,
    },
  });

  expect(storedRecipient.role).toBe(RecipientRole.SIGNER);
  expect(storedRecipient.fields.map((field) => field.type)).toEqual([FieldType.SIGNATURE]);
});
