import { db } from "@graffiti/db";
import { teamMembers } from "@graffiti/db/schema";
import { and, eq } from "drizzle-orm";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TUpdateTeamMemberRequest } from "../../types/team/update-team-member.types";
import { isTeamRoleWithinUserHierarchy } from "../../utils/teams";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamMemberOptions = TUpdateTeamMemberRequest & {
  userId: number;
};

/**
 * Changes a member's role. Only managers may, and never for the owner, a member above them, or to a role above
 * their own.
 */
export const updateTeamMember = async ({
  userId,
  teamId,
  memberId,
  data,
}: UpdateTeamMemberOptions) => {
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
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const currentMember = team.members.find((member) => member.userId === userId);
  const memberToUpdate = team.members.find((member) => member.id === memberId);

  if (!currentMember || !memberToUpdate) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team member does not exist",
    });
  }

  if (memberToUpdate.userId === team.ownerUserId) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Cannot update the owner",
    });
  }

  if (!isTeamRoleWithinUserHierarchy(currentMember.role, memberToUpdate.role)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Cannot update a member with a higher role",
    });
  }

  if (!isTeamRoleWithinUserHierarchy(currentMember.role, data.role)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Cannot update a member to a role higher than your own",
    });
  }

  await db
    .update(teamMembers)
    .set({
      role: data.role,
    })
    .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, team.id)));
};
