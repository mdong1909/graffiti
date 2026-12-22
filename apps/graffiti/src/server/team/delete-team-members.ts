import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TDeleteTeamMembersRequest } from "@graffiti/shared/types/team/delete-team-members.types.ts";
import { isAdmin } from "@graffiti/shared/utils/is-admin.ts";
import { isTeamRoleWithinUserHierarchy } from "@graffiti/shared/utils/teams.ts";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { endMemberships } from "./end-memberships";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamMembersOptions = TDeleteTeamMembersRequest & {
  userId: number;
};

/**
 * Ends members' memberships, for the team's managers, refusing all of them if one is the owner, runs the admin
 * panel, or has a role above the caller's.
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
      members: {
        where: isActiveMember(teamMembers),
        with: {
          user: {
            columns: {
              role: true,
            },
          },
        },
      },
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
    if (member.userId === userId) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Cannot end your own membership",
      });
    }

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

    // Ending a membership switches off the account, and only an admin may do that to another admin.
    if (isAdmin(member.user) && !isAdmin(currentMember.user)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Cannot remove an admin",
      });
    }
  }

  await endMemberships({ userIds: membersToDelete.map((member) => member.userId) });
};
