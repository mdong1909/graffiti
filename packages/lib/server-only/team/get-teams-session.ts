import { db } from "@graffiti/db";
import { teamMembers } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import type { TGetTeamsSessionResponse } from "../../types/team/team-session";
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
      teamClaim: {
        columns: {
          id: true,
          originalSubscriptionClaimId: true,
          memberCount: true,
          recipientCount: true,
          envelopeItemCount: true,
          envelopeContentCount: true,
          envelopeContentImageCount: true,
          flags: true,
        },
      },
      teamGlobalSettings: {
        columns: {
          aiFeaturesEnabled: true,
        },
      },
      members: {
        where: eq(teamMembers.userId, userId),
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
