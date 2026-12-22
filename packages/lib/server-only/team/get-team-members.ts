import { db } from "@graffiti/db";
import { teamMembers } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TGetTeamMembersResponse } from "../../types/team/get-team-members.types";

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
    where: eq(teamMembers.teamId, teamId),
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
    teamRole: member.role,
  }));
};
