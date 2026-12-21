import { DocumentSigningOrder, SendStatus, SigningStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { recipients } from '@graffiti/db/schema';
import { seedPendingDocumentWithFullFields } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { asc, eq } from 'drizzle-orm';
import { expect, test } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';
import {
  clickAddSignerButton,
  getRecipientEmailInputs,
  getRecipientStepCards,
  setRecipientEmail,
  updateEnvelopeDocumentMeta,
} from '../fixtures/envelope-editor';

/**
 * Numbers sort ahead of unordered rows, so numbering anything behind a signed
 * unordered recipient would move it in front of them.
 */

test('[LEGACY_UNORDERED_TAIL]: additions queue behind a locked unordered recipient', async ({ page }) => {
  const { user, team } = await seedUser();
  const { user: alice } = await seedUser();
  const { user: bob } = await seedUser();

  const { document } = await seedPendingDocumentWithFullFields({
    owner: user,
    teamId: team.id,
    recipients: [alice, bob],
    recipientsCreateOptions: [
      { signingOrder: null, signingStatus: SigningStatus.SIGNED, sendStatus: SendStatus.SENT },
      { signingOrder: null, signingStatus: SigningStatus.NOT_SIGNED, sendStatus: SendStatus.NOT_SENT },
    ],
    fields: [],
    updateDocumentOptions: {
      internalVersion: 2,
    },
  });

  await updateEnvelopeDocumentMeta(document.id, { signingOrder: DocumentSigningOrder.SEQUENTIAL });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents/${document.id}/edit?step=uploadAndRecipients`,
  });

  await expect(getRecipientEmailInputs(page)).toHaveCount(2);
  await expect(getRecipientStepCards(page)).toHaveCount(2);

  await expect(getRecipientEmailInputs(page).nth(0)).toHaveValue(alice.email);
  await expect(getRecipientEmailInputs(page).nth(1)).toHaveValue(bob.email);

  await clickAddSignerButton(page);
  await setRecipientEmail(page, 2, 'carol@example.com');

  await expect
    .poll(async () => {
      const foundRecipients = await db.query.recipients.findMany({
        where: eq(recipients.envelopeId, document.id),
      });

      return foundRecipients.find((recipient) => recipient.email === 'carol@example.com')?.id ?? null;
    })
    .not.toBeNull();

  const foundRecipients = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, document.id),
    orderBy: asc(recipients.id),
  });

  expect(foundRecipients.map((recipient) => [recipient.email, recipient.signingOrder])).toEqual([
    [alice.email, null],
    [bob.email, null],
    ['carol@example.com', null],
  ]);

  await expect(getRecipientStepCards(page)).toHaveCount(3);
  await expect(getRecipientEmailInputs(page).nth(2)).toHaveValue('carol@example.com');
});
