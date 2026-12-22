import { db } from "@graffiti/db";
import { teams } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TAdminTeamData } from "../../types/admin/team";

type AdminUpdateTeamOptions = {
  teamId: number;
  data: TAdminTeamData;
};

/**
 * Updates a team's details as an admin.
 */
export const adminUpdateTeam = async ({ teamId, data }: AdminUpdateTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const { name, url } = data;

  if (name === undefined && url === undefined) {
    return;
  }

  await db
    .update(teams)
    .set({
      name,
      url,
    })
    .where(eq(teams.id, teamId));
};
