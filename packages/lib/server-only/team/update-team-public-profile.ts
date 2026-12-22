import { db } from "@graffiti/db";
import { teamProfiles } from "@graffiti/db/schema";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/lib/constants/teams";
import { eq } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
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
