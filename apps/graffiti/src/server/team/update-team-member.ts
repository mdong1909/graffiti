import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TUpdateTeamMemberRequest } from "@graffiti/shared/types/team/update-team-member.types.ts";

import { db } from "../../../db/client";
import { setMemberRole } from "./set-member-role";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamMemberOptions = TUpdateTeamMemberRequest & {
  userId: number;
};

/**
 * Changes a member's role, for someone who may manage people in the team.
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

  await setMemberRole({
    teamId: team.id,
    member: {
      memberId,
    },
    role: data.role,
  });
};
