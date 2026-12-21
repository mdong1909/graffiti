import fs from 'node:fs';
import path from 'node:path';

import { db } from '@graffiti/db/node';
import { organisationClaims, organisationGlobalSettings, teams } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { eq } from 'drizzle-orm';
import { getAppUrl } from './fixtures/app-url';
import { expect, test } from './fixtures/test';
import type { Page } from './fixtures/test';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from './fixtures/authentication';

test.describe.configure({ mode: 'parallel' });

const LOGO_PATH = path.join(__dirname, '../../assets/logo.png');

type MultipartFile = { name: string; mimeType: string; buffer: Buffer };

const enableBrandingAndUpload = async (page: Page) => {
  // Enable custom branding so the file input is no longer disabled.
  await page.getByTestId('enable-branding').click();
  await page.getByRole('option', { name: 'Yes' }).click();

  // Upload the logo file through the real multipart route.
  await page.locator('input[type="file"]').setInputFiles(LOGO_PATH);

  await page.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(page.getByText('Your branding preferences have been updated').first()).toBeVisible();
};

/**
 * POST a logo straight to the dedicated multipart tRPC route using the
 * authenticated browser cookies. This bypasses the client-side form validation,
 * which is the only way to exercise the server-side image validation /
 * sanitisation (`zfdBrandingImageFile` + `optimiseBrandingLogo`) and the entitlement gate.
 */
const postOrganisationBrandingLogo = async (page: Page, organisationId: string, file: MultipartFile | null) => {
  const multipart: Record<string, string | MultipartFile> = {
    payload: JSON.stringify({ organisationId }),
  };

  if (file) {
    multipart.brandingLogo = file;
  }

  return await page.context().request.post(`${getAppUrl()}/api/trpc/organisation.settings.updateBrandingLogo`, {
    headers: WEBAPP_ORIGIN_HEADERS,
    multipart,
  });
};

/**
 * Grant the organisation the custom-branding and legacy envelope claim flags.
 */
const grantCustomBranding = async (organisationClaimId: string) => {
  await db
    .update(organisationClaims)
    .set({
      flags: { allowLegacyEnvelopes: true, allowCustomBranding: true },
    })
    .where(eq(organisationClaims.id, organisationClaimId));
};

test('[BRANDING_LOGO]: uploads an organisation branding logo via the dedicated route', async ({ page }) => {
  const { user, organisation } = await seedUser({ isPersonalOrganisation: false });

  await grantCustomBranding(organisation.organisationClaim.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/o/${organisation.url}/settings/branding`,
  });

  await enableBrandingAndUpload(page);

  const settings = assertFound(
    await db.query.organisationGlobalSettings.findFirst({
      where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
    }),
    'organisation settings',
  );

  expect(settings.brandingLogo).toBeTruthy();

  const logoResponse = await page.request.get(`${getAppUrl()}/api/branding/logo/organisation/${organisation.id}`);

  expect(logoResponse.ok()).toBeTruthy();
  expect(logoResponse.headers()['content-type']).toContain('image/');
});

test('[BRANDING_LOGO]: uploads a team branding logo via the dedicated route', async ({ page }) => {
  const { user, team, organisation } = await seedUser({ isPersonalOrganisation: false });

  await grantCustomBranding(organisation.organisationClaim.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/branding`,
  });

  await enableBrandingAndUpload(page);

  // TeamGlobalSettings has no `teamId` column (the FK lives on Team), so read it
  // through the team relation.
  const teamWithSettings = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
      with: {
        teamGlobalSettings: true,
      },
    }),
    'team',
  );

  expect(teamWithSettings.teamGlobalSettings?.brandingLogo).toBeTruthy();

  const logoResponse = await page.request.get(`${getAppUrl()}/api/branding/logo/team/${team.id}`);

  expect(logoResponse.ok()).toBeTruthy();
  expect(logoResponse.headers()['content-type']).toContain('image/');
});

test('[BRANDING_LOGO]: clears the organisation branding logo when the user removes it', async ({ page }) => {
  const { user, organisation } = await seedUser({ isPersonalOrganisation: false });

  await grantCustomBranding(organisation.organisationClaim.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/o/${organisation.url}/settings/branding`,
  });

  await enableBrandingAndUpload(page);

  // Confirm the logo was stored before we clear it.
  const settings = assertFound(
    await db.query.organisationGlobalSettings.findFirst({
      where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
    }),
    'organisation settings',
  );

  expect(settings.brandingLogo).toBeTruthy();

  // Remove the logo and save again.
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Save changes' }).first().click();

  // Clearing the logo persists an empty string via the dedicated route.
  await expect
    .poll(async () => {
      const updated = assertFound(
        await db.query.organisationGlobalSettings.findFirst({
          where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
        }),
        'organisation settings',
      );

      return updated.brandingLogo;
    })
    .toBe('');
});

test('[BRANDING_LOGO]: validates and sanitises the logo on the server', async ({ page }) => {
  const { user, organisation } = await seedUser({ isPersonalOrganisation: false });

  await grantCustomBranding(organisation.organisationClaim.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/o/${organisation.url}/settings/branding`,
  });

  // Positive control: a genuine PNG is accepted and stored. This also proves the
  // direct multipart request shape matches what the route expects.
  const validResponse = await postOrganisationBrandingLogo(page, organisation.id, {
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: fs.readFileSync(LOGO_PATH),
  });

  expect(validResponse.ok()).toBeTruthy();

  const afterValid = assertFound(
    await db.query.organisationGlobalSettings.findFirst({
      where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
    }),
    'organisation settings',
  );

  expect(afterValid.brandingLogo).toBeTruthy();

  // Bytes that pass the MIME/size allowlist but are not a real image must be
  // rejected by the server (the image re-encode) without changing stored state.
  const invalidResponse = await postOrganisationBrandingLogo(page, organisation.id, {
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('this is definitely not a valid png'),
  });

  expect(invalidResponse.ok()).toBeFalsy();
  expect(invalidResponse.status()).toBeGreaterThanOrEqual(400);
  expect(invalidResponse.status()).toBeLessThan(500);

  const afterInvalid = assertFound(
    await db.query.organisationGlobalSettings.findFirst({
      where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
    }),
    'organisation settings',
  );

  // The previously stored, valid logo is left untouched by the rejected upload.
  expect(afterInvalid.brandingLogo).toBe(afterValid.brandingLogo);
});
