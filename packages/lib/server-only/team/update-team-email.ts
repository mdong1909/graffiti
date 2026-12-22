import { db } from "@graffiti/db";
import { teamEmails } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamEmailOptions = {
  userId: number;
  teamId: number;
  data: {
    name: string;
  };
};

export const updateTeamEmail = async ({
  userId,
  teamId,
  data,
}: UpdateTeamEmailOptions): Promise<void> => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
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
    .update(teamEmails)
    .set({
      // Note: Never allow the email to be updated without re-verifying via email.
      name: data.name,
    })
    .where(eq(teamEmails.teamId, teamId));
};
