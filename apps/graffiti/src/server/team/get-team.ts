import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type GetTeamByIdOptions = {
  userId: number;
  teamId: number;
};

/**
 * A team the person is an active member of, for code that starts from a record's team. For the team they work in, use
 * `getActiveTeam`.
 */
export const getTeamById = async ({ userId, teamId }: GetTeamByIdOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
      }),
    with: {
      teamEmail: true,
      members: {
        where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
        columns: {
          role: true,
          isAdmin: true,
        },
      },
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const { members, teamGlobalSettings, ...rest } = team;

  return {
    ...rest,
    access: members[0],
    teamSettings: teamGlobalSettings,
  };
};
