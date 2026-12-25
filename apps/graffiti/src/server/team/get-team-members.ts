import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TGetTeamMembersResponse } from "@graffiti/shared/types/team/get-team-members.types.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

export type GetTeamMembersOptions = {
  userId: number;
  teamId: number;
};

/**
 * Every member of the team, for any member of it.
 */
export const getTeamMembers = async ({
  userId,
  teamId,
}: GetTeamMembersOptions): Promise<TGetTeamMembersResponse> => {
  const members = await db.query.teamMembers.findMany({
    where: and(eq(teamMembers.teamId, teamId), isActiveMember(teamMembers)),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
          avatarImageId: true,
        },
      },
    },
  });

  if (!members.some((member) => member.userId === userId)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  return members.map((member) => ({
    id: member.id,
    userId: member.userId,
    createdAt: member.createdAt,
    email: member.user.email,
    name: member.user.name,
    avatarImageId: member.user.avatarImageId,
    role: member.role,
    isAdmin: member.isAdmin,
  }));
};
