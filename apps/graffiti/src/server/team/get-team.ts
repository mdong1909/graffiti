import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type GetTeamByIdOptions = {
  userId: number;
  estateId: number;
};

/**
 * A team the person is an active member of, for code that starts from a record's team. For the team they work in, use
 * `getActiveTeam`.
 */
export const getTeamById = async ({ userId, estateId }: GetTeamByIdOptions) => {
  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
      }),
    with: {
      teamEmail: true,
      members: {
        where: and(eq(estateMembers.userId, userId), isActiveMember(estateMembers)),
        columns: {
          role: true,
          isAdmin: true,
        },
      },
      estateGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const { members, estateGlobalSettings, ...rest } = team;

  return {
    ...rest,
    access: members[0],
    teamSettings: estateGlobalSettings,
  };
};
