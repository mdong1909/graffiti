import { db } from "@graffiti/db";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { buildTeamAccessCondition } from "./team-access";

export type AssertTeamManagerOptions = {
  teamId: number;
  userId: number;
};

/**
 * Throws unless the user can manage the team. A team the user cannot see is reported as not found.
 */
export const assertTeamManager = async ({ teamId, userId }: AssertTeamManagerOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP.MANAGE_TEAM,
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }
};
