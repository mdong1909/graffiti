import { db } from '@graffiti/db/node';
import { organisationMonthlyStats } from '@graffiti/db/schema';
import { seedOrganisationMembers } from '@graffiti/db/seed/organisations';
import { seedTeam, seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { generateDatabaseId, nanoid } from '@graffiti/lib/universal/id';
import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import { expect, test } from '../../fixtures/test';

import { apiSignin } from '../../fixtures/authentication';
import { waitForHydration } from '../../fixtures/hydration';

test.describe.configure({ mode: 'parallel' });

test('[ADMIN][TEAM]: the team page lists the team members', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { team } = await seedTeam();
  const member = await seedTeamMember({
    teamId: team.id,
    name: 'Listed Member',
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/teams/${team.id}`,
  });

  await expect(page.getByRole('heading', { name: 'Manage team' })).toBeVisible();
  await expect(page.getByRole('row', { name: member.email })).toBeVisible();
});

test('[ADMIN][ORGANISATION]: removing a member takes them off the table without a reload', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });
  const [member] = await seedOrganisationMembers({
    members: [
      {
        email: `removable-${nanoid()}@test.graffiti.test`,
        name: 'Removable Member',
        organisationRole: 'MEMBER',
      },
    ],
    organisationId: organisation.id,
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisations/${organisation.id}`,
  });

  await waitForHydration(page, 'table button');

  const memberRow = page.getByRole('row', { name: member.email });

  await memberRow.getByRole('button', { name: 'Remove' }).click();

  const dialog = page.getByRole('dialog');

  await dialog.getByRole('button', { name: 'Remove member' }).click();

  await expect(dialog).not.toBeVisible();
  await expect(memberRow).not.toBeVisible();
});

test('[ADMIN][TEAM]: an unknown team id shows the not-found page', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: '/admin/teams/999999999',
  });

  await expect(page.getByRole('heading', { name: 'Team not found' })).toBeVisible();
});

test('[ADMIN][CLAIMS]: the claims page lists the built-in claims', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: '/admin/claims',
  });

  await expect(page.getByRole('heading', { name: 'Subscription Claims' })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Free\b/ })).toBeVisible();
});

test('[ADMIN][ORGANISATION_STATS]: the stats page finds an organisation by id', async ({ page }) => {
  const { user: adminUser } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser({ isPersonalOrganisation: false });

  await db.insert(organisationMonthlyStats).values({
    id: generateDatabaseId('org_monthly_stat'),
    organisationId: organisation.id,
    period: currentMonthlyPeriod(),
    documentCount: 3,
  });

  await apiSignin({
    page,
    email: adminUser.email,
    redirectPath: `/admin/organisation-stats?query=${organisation.id}`,
  });

  await expect(page.getByRole('heading', { name: 'Organisation Stats' })).toBeVisible();
  await expect(page.getByRole('row', { name: organisation.name })).toHaveCount(1);
});
