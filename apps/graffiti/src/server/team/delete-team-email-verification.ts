import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateEmailVerifications } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamEmailVerificationOptions = {
  userId: number;
  estateId: number;
};

export const deleteTeamEmailVerification = async ({
  userId,
  estateId,
}: DeleteTeamEmailVerificationOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "estate.manage",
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

  await db.delete(estateEmailVerifications).where(eq(estateEmailVerifications.estateId, estateId));
};
