import { TeamMemberRole } from '@graffiti/db/enums';
import { seedTeamMember, seedTeamMembers } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { alphaid as nanoid } from '@graffiti/lib/universal/id';
import { expect, test } from '../fixtures/test';

import { apiSignin, apiSignout } from '../fixtures/authentication';
import { clickDropdownMenuItem, openDropdownMenu } from '../fixtures/generic';

test('[TEAMS]: can remove a team member', async ({ page }) => {
  const { user: owner, team } = await seedUser();

  const member = await seedTeamMember({
    teamId: team.id,
    name: 'Direct Member',
    role: TeamMemberRole.MEMBER,
  });

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: `/t/${team.url}/settings/members`,
  });

  const memberRow = page.getByTestId('team-members-list').getByRole('listitem').filter({ hasText: member.email });

  await expect(memberRow).toBeVisible();

  await openDropdownMenu(page, memberRow.getByRole('button').last());

  const removeMenuItem = page.getByRole('menuitem', { name: 'Remove' });

  await expect(removeMenuItem).toBeEnabled();
  await removeMenuItem.click();

  await page.getByRole('button', { name: 'Remove' }).click();

  await expect(page.getByText('You have successfully removed this user from the team.').first()).toBeVisible();

  await page.reload();
  await expect(
    page.getByTestId('team-members-list').getByRole('listitem').filter({ hasText: owner.email }),
  ).toBeVisible();
  await expect(
    page.getByTestId('team-members-list').getByRole('listitem').filter({ hasText: member.email }),
  ).toHaveCount(0);
});

test('[TEAMS]: member invites', async ({ page }) => {
  const { user, team } = await seedUser();
  const { user: user2 } = await seedUser();
  const { user: user3 } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/members`,
  });

  await page.getByRole('button', { name: 'Invite member' }).click();
  await page.getByRole('textbox', { name: 'Email address *' }).click();
  await page.getByRole('textbox', { name: 'Email address *' }).fill(user2.email);
  await page.getByRole('button', { name: 'Add more' }).click();

  await page.locator(String.raw`input[name="invitations\.1\.email"]`).fill(user3.email);
  await page.getByRole('button', { name: 'Invite' }).click();

  await page.getByRole('tab', { name: 'Pending' }).click();
  await expect(page.getByText(user2.email)).toBeVisible();
  await expect(page.getByText(user3.email)).toBeVisible();

  const inviteActionBtn = page
    .getByTestId('team-member-invites-list')
    .getByRole('listitem')
    .filter({ hasText: user3.email })
    .getByRole('button');
  await clickDropdownMenuItem(page, inviteActionBtn, 'Remove');

  await expect(page.getByText('Invitation has been deleted').first()).toBeVisible();
  await expect(page.getByText(user3.email)).not.toBeVisible();

  await apiSignout({ page });
  await apiSignin({ page, email: user2.email, redirectPath: `/settings/teams` });
  await page.getByRole('button', { name: 'View invites' }).click();
  await page.getByRole('button', { name: 'Accept' }).click();
  await expect(page.getByText('Invitation accepted').first()).toBeVisible();

  await apiSignout({ page });
  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/settings/members` });

  await expect(page.getByText(user.email)).toBeVisible();
  await expect(page.getByText(user2.email)).toBeVisible();

  const memberActionBtn = page
    .getByTestId('team-members-list')
    .getByRole('listitem')
    .filter({ hasText: user2.email })
    .getByRole('button');
  await clickDropdownMenuItem(page, memberActionBtn, 'Remove');

  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('You have successfully removed').first()).toBeVisible();

  await expect(page.getByText(user.email)).toBeVisible();
  await expect(page.getByText(user2.email)).not.toBeVisible();
});

test('[TEAMS]: leave team', async ({ page }) => {
  const { team } = await seedUser();

  const memberEmail = `member-${nanoid()}@test.graffiti.test`;

  await seedTeamMembers({
    teamId: team.id,
    members: [
      {
        email: memberEmail,
        name: 'Member 1',
        role: TeamMemberRole.MEMBER,
      },
    ],
  });

  await apiSignin({
    page,
    email: memberEmail,
    redirectPath: `/settings/teams`,
  });

  await page
    .getByTestId('user-teams-list')
    .getByRole('listitem')
    .filter({ hasText: team.name })
    .getByRole('button', { name: 'Leave' })
    .click();
  await page.getByRole('button', { name: 'Leave' }).click();

  await expect(page.getByText('You have successfully left this team').first()).toBeVisible();
  await expect(page.getByText('No results found').first()).toBeVisible();
});
