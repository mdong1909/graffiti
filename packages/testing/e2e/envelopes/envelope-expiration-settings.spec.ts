import { db } from '@graffiti/db/node';
import { organisationGlobalSettings, teams } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { extractDerivedTeamSettings } from '@graffiti/lib/utils/teams';
import { eq } from 'drizzle-orm';
import { expect, test } from '../fixtures/test';

import { apiSignin } from '../fixtures/authentication';

test.describe.configure({ mode: 'parallel' });

const getTeamSettings = async ({ teamId }: { teamId: number }) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        organisation: {
          with: {
            organisationGlobalSettings: true,
          },
        },
        teamGlobalSettings: true,
      },
    }),
    'team',
  );

  return extractDerivedTeamSettings(team.organisation.organisationGlobalSettings, team.teamGlobalSettings);
};

test('[ENVELOPE_EXPIRATION]: set custom expiration period at organisation level', async ({ page }) => {
  const { user, organisation } = await seedUser({
    isPersonalOrganisation: false,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/o/${organisation.url}/settings/reminders`,
  });

  // Wait for the form to load.
  await expect(page.getByTestId('envelope-expiration-mode')).toBeVisible();

  // Change the amount to 2.
  const amountInput = page.getByTestId('envelope-expiration-amount');
  await amountInput.clear();
  await amountInput.fill('2');

  // Find all triggers, the unit picker is the one showing Months/Days/etc.
  // In the duration mode, there's a mode select and a unit select.
  // The unit select is inside the duration row, after the number input.
  // Let's find the select trigger that contains the unit text.
  const unitTrigger = page.getByTestId('envelope-expiration-unit');

  await unitTrigger.click();
  await page.getByRole('option', { name: 'Weeks' }).click();

  await page.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(page.getByText('Your reminder preferences have been updated').first()).toBeVisible();

  // Verify via database.
  const orgSettings = assertFound(
    await db.query.organisationGlobalSettings.findFirst({
      where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
    }),
    'organisation settings',
  );

  expect(orgSettings.envelopeExpirationPeriod).toEqual({ unit: 'week', amount: 2 });
});

test('[ENVELOPE_EXPIRATION]: disable expiration at organisation level', async ({ page }) => {
  const { user, organisation } = await seedUser({
    isPersonalOrganisation: false,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/o/${organisation.url}/settings/reminders`,
  });

  // Find the mode select (shows "Custom duration") and change to "Never expires".
  const modeTrigger = page.getByTestId('envelope-expiration-mode');
  await expect(modeTrigger).toBeVisible();

  await modeTrigger.click();
  await page.getByRole('option', { name: 'Never expires' }).click();

  await page.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(page.getByText('Your reminder preferences have been updated').first()).toBeVisible();

  // Verify via database.
  const orgSettings = assertFound(
    await db.query.organisationGlobalSettings.findFirst({
      where: eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId),
    }),
    'organisation settings',
  );

  expect(orgSettings.envelopeExpirationPeriod).toEqual({ disabled: true });
});

test('[ENVELOPE_EXPIRATION]: team inherits expiration from organisation', async () => {
  const { organisation, team } = await seedUser({
    isPersonalOrganisation: false,
  });

  // Set org expiration to 2 weeks directly.
  await db
    .update(organisationGlobalSettings)
    .set({
      envelopeExpirationPeriod: { unit: 'week', amount: 2 },
    })
    .where(eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId));

  // Verify team settings inherit the org setting.
  const teamSettings = await getTeamSettings({ teamId: team.id });

  expect(teamSettings.envelopeExpirationPeriod).toEqual({ unit: 'week', amount: 2 });
});

test('[ENVELOPE_EXPIRATION]: team overrides organisation expiration', async ({ page }) => {
  const { user, organisation, team } = await seedUser({
    isPersonalOrganisation: false,
  });

  // Set org expiration to 2 weeks.
  await db
    .update(organisationGlobalSettings)
    .set({
      envelopeExpirationPeriod: { unit: 'week', amount: 2 },
    })
    .where(eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId));

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/reminders`,
  });

  // The expiration picker mode select should show "Inherit from organisation" by default.
  const modeTrigger = page.getByTestId('envelope-expiration-mode');
  await expect(modeTrigger).toBeVisible();

  // Switch to custom duration.
  await modeTrigger.click();
  await page.getByRole('option', { name: 'Custom duration' }).click();

  // Set to 5 days.
  const amountInput = page.getByTestId('envelope-expiration-amount');
  await amountInput.clear();
  await amountInput.fill('5');

  const unitTrigger = page.getByTestId('envelope-expiration-unit');
  await unitTrigger.click();
  await page.getByRole('option', { name: 'Days' }).click();

  await page.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(page.getByText('Your reminder preferences have been updated').first()).toBeVisible();

  // Verify team setting is overridden.
  const teamSettings = await getTeamSettings({ teamId: team.id });

  expect(teamSettings.envelopeExpirationPeriod).toEqual({ unit: 'day', amount: 5 });
});
