import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateEmails } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamEmailOptions = {
  userId: number;
  estateId: number;
  data: {
    name: string;
  };
};

export const updateTeamEmail = async ({
  userId,
  estateId,
  data,
}: UpdateTeamEmailOptions): Promise<void> => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "estate.manage",
      }),
    with: {
      teamEmail: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (!team.teamEmail) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team email does not exist",
    });
  }

  await db
    .update(estateEmails)
    .set({
      // Note: Never allow the email to be updated without re-verifying via email.
      name: data.name,
    })
    .where(eq(estateEmails.estateId, estateId));
};
