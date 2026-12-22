import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";
import { jobs } from "../jobs/client";

type AdminDeleteTeamOptions = {
  teamId: number;
  /**
   * The name the admin typed to confirm; it must match the team's.
   */
  teamName: string;
  sendEmailToOwner: boolean;
  requestedByUserId: number;
};

export const adminDeleteTeam = async ({
  teamId,
  teamName,
  sendEmailToOwner,
  requestedByUserId,
}: AdminDeleteTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    columns: {
      id: true,
      name: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  if (team.name !== teamName) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Team name does not match",
    });
  }

  // A background job, because orphaning a large number of envelopes can take a while.
  await jobs.triggerJob({
    name: "internal.admin-delete-team",
    payload: {
      teamId: team.id,
      sendEmailToOwner,
      requestedByUserId,
    },
  });
};
