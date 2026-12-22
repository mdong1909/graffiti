import { TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { teamMembers } from "@graffiti/db/schema";
import {
  seedTeam,
  seedTeamForOwner,
  seedTeamMember,
  seedTeamMembers,
} from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import { and, eq } from "drizzle-orm";

import { apiSignin } from "../../../fixtures/authentication";
import { callFate } from "../../../fixtures/fate";
import { expect, test } from "../../../fixtures/test";

type TeamMemberNode = {
  id: string;
  userId: number;
  teamRole: TeamMemberRole;
};

test("[ADMIN][FATE][TEAM_MEMBERS]: one member in two teams is a separate record per team, each with its own role", async ({
  page,
}) => {
  const { owner, team: teamA } = await seedTeam();
  const member = await seedTeamMember({
    teamId: teamA.id,
    role: TeamMemberRole.MEMBER,
  });

  const teamB = await seedTeamForOwner({
    ownerUserId: owner.id,
    name: "Team B",
    url: `${teamA.url}-b`,
  });

  await seedTeamMembers({
    teamId: teamB.id,
    members: [
      {
        email: member.email,
        role: TeamMemberRole.ADMIN,
      },
    ],
  });

  const findTeamMemberId = async (teamId: number) => {
    const teamMember = assertFound(
      await db.query.teamMembers.findFirst({
        where: and(eq(teamMembers.userId, member.id), eq(teamMembers.teamId, teamId)),
      }),
      "team member",
    );

    return teamMember.id;
  };

  const teamAMemberId = await findTeamMemberId(teamA.id);
  const teamBMemberId = await findTeamMemberId(teamB.id);

  const { user: admin } = await seedUser({ isAdmin: true });

  await apiSignin({ page, email: admin.email, redirectPath: null });

  const readMember = async (teamId: number) => {
    const result = await callFate(page, {
      kind: "query",
      name: "adminTeam",
      args: {
        id: teamId,
      },
      select: ["members.id", "members.userId", "members.teamRole"],
    });

    expect(result.ok).toBe(true);

    const data = (result.ok ? result.data : null) as {
      members: { items: Array<{ node: TeamMemberNode }> };
    };

    return data.members.items.map(({ node }) => node).find((node) => node.userId === member.id);
  };

  const inTeamA = await readMember(teamA.id);
  const inTeamB = await readMember(teamB.id);

  expect(inTeamA).toMatchObject({
    id: teamAMemberId,
    userId: member.id,
    teamRole: TeamMemberRole.MEMBER,
  });

  expect(inTeamB).toMatchObject({
    id: teamBMemberId,
    userId: member.id,
    teamRole: TeamMemberRole.ADMIN,
  });

  expect(teamAMemberId).not.toBe(teamBMemberId);
});
