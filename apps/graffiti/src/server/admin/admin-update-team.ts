import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TAdminTeamData } from "@graffiti/shared/types/admin/team.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";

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
