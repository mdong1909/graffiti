import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, teamMembers, teams } from "../../../db/schema/index";
import { jobs } from "../jobs/client";

type AdminDeleteTeamMemberOptions = {
  teamId: number;
  memberId: string;
};

/**
 * Removes a member from a team as an admin. The owner cannot be removed until ownership is transferred.
 */
export const adminDeleteTeamMember = async ({ teamId, memberId }: AdminDeleteTeamMemberOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    columns: {
      id: true,
      ownerUserId: true,
    },
    with: {
      members: {
        where: eq(teamMembers.id, memberId),
        columns: {
          id: true,
          userId: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const [memberToDelete] = team.members;

  if (!memberToDelete) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Member not found in this team",
    });
  }

  if (memberToDelete.userId === team.ownerUserId) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Cannot remove the team owner. Transfer ownership first.",
    });
  }

  await db.transaction(async (tx) => {
    // Envelopes they authored still point at them, so hand those to the owner to keep them reachable.
    await tx
      .update(envelopes)
      .set({
        userId: team.ownerUserId,
      })
      .where(and(eq(envelopes.userId, memberToDelete.userId), eq(envelopes.teamId, team.id)));

    await tx
      .delete(teamMembers)
      .where(and(eq(teamMembers.id, memberToDelete.id), eq(teamMembers.teamId, team.id)));
  });

  await jobs.triggerJob({
    name: "send.team-member-left.email",
    payload: {
      teamId: team.id,
      memberUserId: memberToDelete.userId,
    },
  });
};
