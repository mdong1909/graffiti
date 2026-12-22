import type { TGetTeamsSessionResponse } from "@graffiti/shared/types/team/team-session.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

/**
 * Every team the user belongs to, with their role in it.
 */
export const getTeamsSession = async ({
  userId,
}: {
  userId: number;
}): Promise<TGetTeamsSessionResponse> => {
  const teams = await db.query.teams.findMany({
    where: (team) => buildTeamAccessCondition(team, { teamId: undefined, userId }),
    columns: {
      id: true,
      type: true,
      name: true,
      url: true,
      createdAt: true,
      updatedAt: true,
      avatarImageId: true,
      ownerUserId: true,
    },
    with: {
      teamEmail: {
        columns: {
          email: true,
        },
      },
      teamGlobalSettings: {
        columns: {
          aiFeaturesEnabled: true,
        },
      },
      members: {
        where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
        columns: {
          role: true,
        },
      },
    },
    orderBy: (team, { asc }) => [asc(team.createdAt)],
  });

  return teams.map(({ members, teamGlobalSettings, ...team }) => ({
    ...team,
    currentTeamRole: members[0].role,
    preferences: {
      aiFeaturesEnabled: teamGlobalSettings.aiFeaturesEnabled,
    },
  }));
};
