import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { desc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMemberInvites, teamMembers, teamMonthlyStats, teams } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

type GetAdminTeamOptions = {
  teamId: number;
};

/**
 * A team with everything the admin team page shows: owner, settings, monthly stats, members and pending
 * invites.
 */
export const getAdminTeam = async ({ teamId }: GetAdminTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    with: {
      owner: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      teamEmail: true,
      teamGlobalSettings: true,
      monthlyStats: {
        orderBy: desc(teamMonthlyStats.period),
      },
      members: {
        where: isActiveMember(teamMembers),
        orderBy: desc(teamMembers.createdAt),
        columns: {
          id: true,
          userId: true,
          role: true,
          createdAt: true,
        },
        with: {
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      },
      invites: {
        where: eq(teamMemberInvites.status, TeamMemberInviteStatus.PENDING),
        orderBy: desc(teamMemberInvites.createdAt),
        columns: {
          id: true,
          email: true,
          createdAt: true,
          role: true,
          status: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const { members, invites, ...rest } = team;

  return {
    ...rest,
    memberCount: members.length,
    teamMembers: members,
    pendingInvites: invites,
  };
};
