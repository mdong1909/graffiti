import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, teamMembers } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { buildTeamAccessCondition } from "./team-access";

type LeaveTeamOptions = {
  userId: number;
  teamId: number;
};

/**
 * Removes the user from a team they belong to and do not own, handing their documents in it to the owner.
 */
export const leaveTeam = async ({ userId, teamId }: LeaveTeamOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) => buildTeamAccessCondition(team, { teamId, userId }),
    columns: {
      id: true,
      ownerUserId: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (team.ownerUserId === userId) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You cannot leave a team you own. Please transfer ownership first.",
    });
  }

  await db.transaction(async (tx) => {
    // Envelopes they authored still point at them, so hand those to the owner to keep them reachable.
    await tx
      .update(envelopes)
      .set({
        userId: team.ownerUserId,
      })
      .where(and(eq(envelopes.userId, userId), eq(envelopes.teamId, team.id)));

    await tx
      .delete(teamMembers)
      .where(and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, team.id)));
  });

  await jobs.triggerJob({
    name: "send.team-member-left.email",
    payload: {
      teamId: team.id,
      memberUserId: userId,
    },
  });
};
