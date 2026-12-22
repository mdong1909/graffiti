import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type GetTeamByIdOptions = {
  userId: number;
  teamId: number;
};

export const getTeamById = async ({ userId, teamId }: GetTeamByIdOptions) => {
  return await getTeam({
    teamReference: teamId,
    userId,
  });
};

export type GetTeamByUrlOptions = {
  userId: number;
  teamUrl: string;
};

export type TGetTeamByUrlResponse = Awaited<ReturnType<typeof getTeamByUrl>>;

/**
 * Get a team given a team URL.
 */
export const getTeamByUrl = async ({ userId, teamUrl }: GetTeamByUrlOptions) => {
  return await getTeam({
    teamReference: teamUrl,
    userId,
  });
};

/**
 * Get a team the user belongs to by its ID or URL.
 */
export const getTeam = async ({
  teamReference,
  userId,
}: {
  teamReference: number | string;
  userId: number;
}) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      and(
        buildTeamAccessCondition(team, { teamId: undefined, userId }),
        typeof teamReference === "number" ? eq(team.id, teamReference) : undefined,
        typeof teamReference === "string" ? eq(team.url, teamReference) : undefined,
      ),
    with: {
      teamEmail: true,
      members: {
        where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
        columns: {
          role: true,
        },
      },
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const { members, teamGlobalSettings, ...rest } = team;

  return {
    ...rest,
    currentTeamRole: members[0].role,
    teamSettings: teamGlobalSettings,
  };
};
