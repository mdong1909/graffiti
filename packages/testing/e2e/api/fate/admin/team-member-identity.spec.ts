import { TeamMemberRole } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { organisationMembers, teams } from '@graffiti/db/schema';
import { seedTeam, seedTeamMember } from '@graffiti/db/seed/teams';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { createTeamMembers } from '@graffiti/lib/server-only/team/create-team-members';
import { and, eq } from 'drizzle-orm';
import { expect, test } from '../../../fixtures/test';

import { apiSignin } from '../../../fixtures/authentication';
import { callFate } from '../../../fixtures/fate';
import { createTeam } from '../../../fixtures/teams';

type TeamMemberNode = {
  id: string;
  memberId: string;
  userId: number;
  teamRole: TeamMemberRole;
};

test('[ADMIN][FATE][TEAM_MEMBERS]: one member in two teams is a separate record per team, each with its own role', async ({
  page,
}) => {
  const { owner, team: teamA, organisation } = await seedTeam();
  const member = await seedTeamMember({
    teamId: teamA.id,
    role: TeamMemberRole.MEMBER,
  });

  const teamBUrl = `${teamA.url}-b`;

  await createTeam({
    userId: owner.id,
    teamName: 'Team B',
    teamUrl: teamBUrl,
    organisationId: organisation.id,
    inheritMembers: false,
  });

  const teamB = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.url, teamBUrl),
    }),
    'team',
  );

  const organisationMember = assertFound(
    await db.query.organisationMembers.findFirst({
      where: and(eq(organisationMembers.userId, member.id), eq(organisationMembers.organisationId, organisation.id)),
    }),
    'organisation member',
  );

  await createTeamMembers({
    userId: owner.id,
    teamId: teamB.id,
    membersToCreate: [
      {
        organisationMemberId: organisationMember.id,
        teamRole: TeamMemberRole.ADMIN,
      },
    ],
  });

  const { user: admin } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: admin.email, redirectPath: null });

  const readMember = async (teamId: number) => {
    const result = await callFate(page, {
      kind: 'query',
      name: 'adminTeam',
      args: {
        id: teamId,
      },
      select: ['teamMembers.id', 'teamMembers.memberId', 'teamMembers.userId', 'teamMembers.teamRole'],
    });

    expect(result.ok).toBe(true);

    const data = (result.ok ? result.data : null) as { teamMembers: { items: Array<{ node: TeamMemberNode }> } };

    return data.teamMembers.items.map(({ node }) => node).find((node) => node.userId === member.id);
  };

  const inTeamA = await readMember(teamA.id);
  const inTeamB = await readMember(teamB.id);

  expect(inTeamA).toEqual({
    id: `${teamA.id}:${organisationMember.id}`,
    memberId: organisationMember.id,
    userId: member.id,
    teamRole: TeamMemberRole.MEMBER,
  });

  expect(inTeamB).toEqual({
    id: `${teamB.id}:${organisationMember.id}`,
    memberId: organisationMember.id,
    userId: member.id,
    teamRole: TeamMemberRole.ADMIN,
  });
});
