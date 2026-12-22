import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamEmailVerifications } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamEmailVerificationOptions = {
  userId: number;
  teamId: number;
};

export const deleteTeamEmailVerification = async ({
  userId,
  teamId,
}: DeleteTeamEmailVerificationOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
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

  await db.delete(teamEmailVerifications).where(eq(teamEmailVerifications.teamId, teamId));
};
