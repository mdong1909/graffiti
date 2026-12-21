import { db } from '@graffiti/db/node';
import { organisations } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { eq } from 'drizzle-orm';
import type { Page } from '../../fixtures/test';
import { expect, test } from '../../fixtures/test';

import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { apiSignin } from '../../fixtures/authentication';
import { waitForHydration } from '../../fixtures/hydration';

test('[ADMIN]: update envelope content claims for an organisation', async ({ page }) => {
  const { user: adminUser } = await seedUser({
    isAdmin: true,
  });

  const { organisation } = await seedUser({
    isPersonalOrganisation: false,
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForOrganisationPage(page);

  await expect(page.getByText('Manage organisation')).toBeVisible();

  const contentCountInput = page.getByLabel('Envelope Content Count', { exact: true });
  const imageCountInput = page.getByLabel('Envelope Content Image Count', { exact: true });

  // Everything is unlimited by default.
  await expect(contentCountInput).toHaveValue('0');
  await expect(imageCountInput).toHaveValue('0');

  await contentCountInput.fill('25');
  await imageCountInput.fill('5');

  // "Update role" buttons also match a non-exact name.
  await page.getByRole('button', { name: 'Update', exact: true }).last().click();

  await expect(async () => {
    const organisationWithClaim = await db.query.organisations.findFirst({
      where: eq(organisations.id, organisation.id),
      with: {
        organisationClaim: true,
      },
    });

    const claim = organisationWithClaim?.organisationClaim;

    if (!claim) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation claim not found' });
    }

    expect(claim.envelopeContentCount).toBe(25);
    expect(claim.envelopeContentImageCount).toBe(5);
  }).toPass({ timeout: 10_000 });

  // The saved values are shown when the page is loaded again.
  await page.reload();

  await waitForOrganisationPage(page);

  await expect(page.getByLabel('Envelope Content Count', { exact: true })).toHaveValue('25');
  await expect(page.getByLabel('Envelope Content Image Count', { exact: true })).toHaveValue('5');
});

// The page renders on the server, so its buttons show before React can handle a click on them.
const waitForOrganisationPage = async (page: Page) => {
  await waitForHydration(page, 'table button');
};
