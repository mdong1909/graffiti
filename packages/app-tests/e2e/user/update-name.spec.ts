import { db } from '@graffiti/db/node';
import { users } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import { expect, test } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';
import { signSignaturePad } from '../fixtures/signature';

test('[USER] update full name', async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: '/settings/profile' });

  await page.getByLabel('Full Name').fill('John Doe');

  await signSignaturePad(page);

  await page.getByRole('button', { name: 'Update profile' }).click();

  // wait for it to finish
  await expect(page.getByText('Profile updated', { exact: true })).toBeVisible();

  await page.waitForURL('/settings/profile');

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.email, user.email),
    }),
    'user',
  );

  expect(updatedUser.name).toEqual('John Doe');
});
