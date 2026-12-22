import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { generateDatabaseId, prefixedId } from "@graffiti/shared/id.ts";
import { TeamMemberRole, TeamType } from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";

import { db } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import {
  teamAuthenticationPortals,
  teamGlobalSettings,
  teamMembers,
  teams,
} from "../../../db/schema/index";

export type CreateTeamOptions = {
  /**
   * ID of the user creating the team. They become its owner and an admin member.
   */
  userId: number;

  /**
   * Name of the team to display.
   */
  teamName: string;

  /**
   * Unique URL of the team.
   *
   * Used as the URL path, example: https://example.com/t/{teamUrl}/settings
   */
  teamUrl: string;

  type?: TeamType;
};

export const createTeam = async ({
  userId,
  teamName,
  teamUrl,
  type = TeamType.TEAM,
}: CreateTeamOptions) => {
  return await db
    .transaction(async (tx) => {
      const [teamSettings] = await tx
        .insert(teamGlobalSettings)
        .values({
          ...generateDefaultTeamSettings(),
          id: generateDatabaseId("team_setting"),
        })
        .returning();

      const [teamAuthenticationPortal] = await tx
        .insert(teamAuthenticationPortals)
        .values({
          id: generateDatabaseId("team_sso"),
        })
        .returning();

      const [team] = await tx
        .insert(teams)
        .values({
          type,
          name: teamName,
          url: teamUrl,
          ownerUserId: userId,
          teamGlobalSettingsId: teamSettings.id,
          teamAuthenticationPortalId: teamAuthenticationPortal.id,
        })
        .returning();

      await tx.insert(teamMembers).values({
        id: generateDatabaseId("member"),
        role: TeamMemberRole.ADMIN,
        userId,
        teamId: team.id,
      });

      return team;
    })
    .catch((error: unknown) => {
      if (isUniqueViolation(error)) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: "Team URL already exists",
        });
      }

      throw error;
    });
};

type CreatePersonalTeamOptions = {
  userId: number;
  teamUrl?: string;
  throwErrorOnTeamCreationFailure?: boolean;
};

/**
 * The team every new account gets.
 */
export const createPersonalTeam = async ({
  userId,
  teamUrl,
  throwErrorOnTeamCreationFailure = false,
}: CreatePersonalTeamOptions) => {
  return await createTeam({
    userId,
    teamName: "Personal Team",
    teamUrl: teamUrl ?? prefixedId("personal"),
    type: TeamType.PERSONAL,
  }).catch((error: unknown) => {
    logger.error(error);

    if (throwErrorOnTeamCreationFailure) {
      throw error;
    }

    return undefined;
  });
};
