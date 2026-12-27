import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TUpdateTeamMemberRequest } from "@graffiti/shared/types/team/update-team-member.types.ts";

import { db } from "../../../db/client";
import { setMemberAccess } from "./set-member-access";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamMemberOptions = TUpdateTeamMemberRequest & {
  userId: number;
};

/**
 * Changes a member's role, and whether they are an admin, for someone who may manage people in the team.
 */
export const updateTeamMember = async ({
  userId,
  estateId,
  memberId,
  data,
}: UpdateTeamMemberOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "people.manage",
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  await setMemberAccess({
    estateId: team.id,
    member: {
      memberId,
    },
    access: data,
  });
};
