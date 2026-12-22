import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TDeleteTeamMembersRequest } from "@graffiti/shared/types/team/delete-team-members.types.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";
import { and, eq, inArray, ne } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, teamMembers } from "../../../db/schema/index";
import { jobs } from "../jobs/client";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamMembersOptions = TDeleteTeamMembersRequest & {
  userId: number;
};

/**
 * Removes members from the team, for its managers, refusing all of them if one is the owner or has a role above
 * the caller's. Their documents in the team go to the owner.
 */
export const deleteTeamMembers = async ({
  userId,
  teamId,
  memberIds,
}: DeleteTeamMembersOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    columns: {
      id: true,
      ownerUserId: true,
    },
    with: {
      members: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const currentMember = team.members.find((member) => member.userId === userId);

  if (!currentMember) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const membersToDelete = team.members.filter((member) => memberIds.includes(member.id));

  for (const member of membersToDelete) {
    // Ownership must be transferred before the owner can go.
    if (member.userId === team.ownerUserId) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Cannot remove the team owner",
      });
    }

    if (!isTeamRoleWithinUserHierarchy(currentMember.role, member.role)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Cannot remove a member with a higher role",
      });
    }
  }

  if (membersToDelete.length === 0) {
    return;
  }

  const removedUserIds = membersToDelete.map((member) => member.userId);

  await db.transaction(async (tx) => {
    // Envelopes they authored still point at them, so hand those to the owner to keep them reachable.
    await tx
      .update(envelopes)
      .set({
        userId: team.ownerUserId,
      })
      .where(and(inArray(envelopes.userId, removedUserIds), eq(envelopes.teamId, team.id)));

    await tx.delete(teamMembers).where(
      and(
        inArray(
          teamMembers.id,
          membersToDelete.map((member) => member.id),
        ),
        eq(teamMembers.teamId, team.id),
        ne(teamMembers.userId, team.ownerUserId),
      ),
    );
  });

  for (const member of membersToDelete) {
    await jobs.triggerJob({
      name: "send.team-member-left.email",
      payload: {
        teamId: team.id,
        memberUserId: member.userId,
      },
    });
  }
};
