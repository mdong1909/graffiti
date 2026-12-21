import { RecipientRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { recipients } from '@graffiti/db/schema';
import { seedPendingDocumentWithFullFields } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import { expect, test } from '../../../fixtures/test';

import { apiSignin } from '../../../fixtures/authentication';
import { trpcMutation } from '../../../fixtures/recipient-api';

test('[ADMIN][TRPC][UPDATE_RECIPIENT]: a CC turned into a signer takes the next signing order', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { user: owner, team } = await seedUser();

  const { recipients: seededRecipients } = await seedPendingDocumentWithFullFields({
    owner,
    teamId: team.id,
    recipients: ['signer@test.documenso.com', 'copied@test.documenso.com'],
    recipientsCreateOptions: [
      {
        signingOrder: 1,
      },
      {
        role: RecipientRole.CC,
        signingOrder: null,
      },
    ],
    fields: [],
  });

  const ccRecipient = assertFound(
    seededRecipients.find((recipient) => recipient.role === RecipientRole.CC),
    'CC recipient',
  );

  await apiSignin({ page, email: adminUser.email });

  const res = await trpcMutation(page.context().request, 'admin.recipient.update', {
    id: ccRecipient.id,
    role: RecipientRole.SIGNER,
  });

  expect(res.ok()).toBeTruthy();

  const updatedRecipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.id, ccRecipient.id),
    }),
    'recipient',
  );

  expect(updatedRecipient.role).toBe(RecipientRole.SIGNER);
  expect(updatedRecipient.signingOrder).toBe(2);
});
