import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { TDeleteTeamMembersRequest } from "@graffiti/shared/types/team/delete-team-members.types.ts";

import { db } from "../../../db/client";
import { estateMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { endMemberships } from "./end-memberships";
import { buildTeamAccessCondition } from "./team-access";

export type DeleteTeamMembersOptions = TDeleteTeamMembersRequest & {
  userId: number;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Ends members' memberships, for someone who may manage people in the team, refusing all of them if one is the owner
 * or the caller.
 */
export const deleteTeamMembers = async ({
  userId,
  estateId,
  memberIds,
  requestMetadata,
}: DeleteTeamMembersOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "people.manage",
      }),
    columns: {
      id: true,
      ownerUserId: true,
    },
    with: {
      members: {
        where: isActiveMember(estateMembers),
      },
    },
  });

  if (!team) {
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
  }

  await endMemberships({
    userIds: membersToDelete.map((member) => member.userId),
    endedById: userId,
    requestMetadata,
  });
};
