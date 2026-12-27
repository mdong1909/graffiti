import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { db } from "../../../db/client";
import { estates } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamOptions = {
  userId: number;
  estateId: number;
  name: string;
};

export const updateTeam = async ({ userId, estateId, name }: UpdateTeamOptions): Promise<void> => {
  const updatedTeams = await db
    .update(estates)
    .set({
      name,
    })
    .where(
      buildTeamAccessCondition(estates, {
        estateId,
        userId,
        permission: "estate.manage",
      }),
    )
    .returning({ id: estates.id });

  if (updatedTeams.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }
};
