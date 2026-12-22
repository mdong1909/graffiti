import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { db } from "../../../db/client";
import { buildTeamAccessCondition } from "./team-access";

export type GetTeamSettingsOptions = {
  userId?: number;
  teamId: number;
};

/**
 * You must provide userId if you want to validate whether the user can access the team settings.
 */
export const getTeamSettings = async ({ userId, teamId }: GetTeamSettingsOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team, { eq }) =>
      userId !== undefined
        ? buildTeamAccessCondition(team, { teamId, userId })
        : eq(team.id, teamId),
    with: {
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  return team.teamGlobalSettings;
};
