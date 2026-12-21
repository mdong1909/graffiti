import { TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { seedTeam, seedTeamMember } from '@graffiti/db/seed/teams';
import { expect, test } from '../../fixtures/test';

import { teamProfiles, teams } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { apiSignin } from '../../fixtures/authentication';
import { callFate } from '../../fixtures/fate';
import type { Page } from '../../fixtures/test';

test.describe.configure({ mode: 'parallel' });

/**
 * Editing the team public profile is a team-management action and must require
 * MANAGE_TEAM, consistent with renaming the team or changing its URL.
 */
test('[TEAMS]: a member cannot edit the team public profile', async ({ page }) => {
  const { team, owner } = await seedTeam();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await apiSignin({ page, email: member.email, redirectPath: null });

  const profileResult = await updateTeam(page, {
    teamId: team.id,
    data: {
      profileEnabled: true,
      profileBio: 'edited-by-member',
    },
  });

  expect(profileResult.ok).toBe(false);

  const profile = await db.query.teamProfiles.findFirst({
    where: eq(teamProfiles.teamId, team.id),
  });
  expect(profile?.enabled ?? false).toBe(false);
  expect(profile?.bio ?? '').not.toBe('edited-by-member');

  // The name/url path of the same route is also management-gated.
  const nameResult = await updateTeam(page, {
    teamId: team.id,
    data: {
      name: 'renamed-by-member',
    },
  });

  expect(nameResult.ok).toBe(false);

  const reloaded = await db.query.teams.findFirst({
    where: eq(teams.id, team.id),
  });
  expect(reloaded?.name).not.toBe('renamed-by-member');

  expect(owner.id).toBeTruthy();
});

const updateTeam = async (page: Page, input: { teamId: number; data: Record<string, unknown> }) =>
  await callFate(page, {
    kind: 'mutation',
    name: 'team.update',
    input,
    select: ['id'],
  });
