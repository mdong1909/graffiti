import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamOptions = {
  userId: number;
  teamId: number;
  name: string;
};

export const updateTeam = async ({ userId, teamId, name }: UpdateTeamOptions): Promise<void> => {
  const updatedTeams = await db
    .update(teams)
    .set({
      name,
    })
    .where(
      buildTeamAccessCondition(teams, {
        teamId,
        userId,
        permission: "estate.manage",
      }),
    )
    .returning({ id: teams.id });

  if (updatedTeams.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }
};
