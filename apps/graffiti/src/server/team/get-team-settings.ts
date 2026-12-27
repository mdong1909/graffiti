import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { db } from "../../../db/client";
import { buildTeamAccessCondition } from "./team-access";

export type GetTeamSettingsOptions = {
  userId?: number;
  estateId: number;
};

/**
 * You must provide userId if you want to validate whether the user can access the team settings.
 */
export const getTeamSettings = async ({ userId, estateId }: GetTeamSettingsOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team, { eq }) =>
      userId !== undefined
        ? buildTeamAccessCondition(team, { estateId, userId })
        : eq(team.id, estateId),
    with: {
      estateGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  return team.estateGlobalSettings;
};
