import { db } from '@graffiti/db/node';
import { seedUser } from '@graffiti/db/seed/users';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { expect, test } from '@playwright/test';

import { teamProfiles } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { apiSignin } from '../fixtures/authentication';

test('[PUBLIC_PROFILE]: create team profile', async ({ page }) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/public-profile`,
  });

  const publicProfileUrl = team.url;
  const publicProfileBio = `public-profile-bio`;

  await page.getByRole('textbox', { name: 'Bio' }).click();
  await page.getByRole('textbox', { name: 'Bio' }).fill(publicProfileBio);

  await page.getByRole('button', { name: 'Update' }).click();

  await expect(page.getByRole('status').first()).toContainText('Your public profile has been updated.');

  // Check that public profile is disabled.
  await page.goto(`${NEXT_PUBLIC_WEBAPP_URL()}/p/${publicProfileUrl}`);
  await expect(page.locator('body')).toContainText('404 Profile not found');

  // Go back to public profile page.
  await page.goto(`${NEXT_PUBLIC_WEBAPP_URL()}/t/${team.url}/settings/public-profile`);
  await page.getByRole('switch').click();

  // Expect profile to be enabled via db.
  await expect
    .poll(
      async () => {
        const profile = await db.query.teamProfiles.findFirst({
          where: eq(teamProfiles.teamId, team.id),
        });
        return profile?.enabled;
      },
      {
        timeout: 1000,
      },
    )
    .toBeTruthy();

  // Assert values.
  await page.goto(`${NEXT_PUBLIC_WEBAPP_URL()}/p/${publicProfileUrl}`);
  await expect(page.getByRole('main')).toContainText(publicProfileBio);
});
