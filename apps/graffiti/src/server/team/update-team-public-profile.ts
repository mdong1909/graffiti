import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamProfiles } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type UpdatePublicProfileOptions = {
  userId: number;
  teamId: number;
  data: {
    bio?: string;
    enabled?: boolean;
  };
};

export const updateTeamPublicProfile = async ({
  userId,
  teamId,
  data,
}: UpdatePublicProfileOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  await db
    .insert(teamProfiles)
    .values({
      teamId,
      ...data,
    })
    .onConflictDoUpdate({
      target: teamProfiles.teamId,
      set: data,
    });

  const profile = await db.query.teamProfiles.findFirst({
    where: eq(teamProfiles.teamId, teamId),
  });

  return {
    ...team,
    profile: profile ?? null,
  };
};
