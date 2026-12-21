import { seedPendingDocument } from '@graffiti/db/seed/documents';
import { seedUser } from '@graffiti/db/seed/users';
import { expect, test } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';
import { openDropdownMenu } from '../fixtures/generic';

test('[DOCUMENTS]: resending from the document page shows the new email in recent activity without a reload', async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const recipientEmail = `resend-activity-${Date.now()}@test.graffiti.test`;

  const document = await seedPendingDocument(user, team.id, [recipientEmail]);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents/${document.id}`,
  });

  const resentEntry = page.getByText(`You resent an email to ${recipientEmail}`);

  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible();
  await expect(resentEntry).toHaveCount(0);

  await openDropdownMenu(page, page.getByTestId('document-page-view-action-btn'));
  await page.getByRole('menuitem', { name: 'Resend' }).click();

  await page.getByLabel(recipientEmail).click();
  await page.getByRole('button', { name: 'Send reminder' }).click();

  await expect(page.getByText('Document resent', { exact: true })).toBeVisible({
    timeout: 10_000,
  });

  await expect(resentEntry).toBeVisible();
});
