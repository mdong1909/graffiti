import { db } from '@graffiti/db';
import { isUniqueViolation } from '@graffiti/db/errors';
import { organisations, teams } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq, ne } from 'drizzle-orm';

import { logger } from '../../utils/logger';
import { buildTeamAccessCondition } from './team-access';

export type UpdateTeamOptions = {
  userId: number;
  teamId: number;
  data: {
    name?: string;
    url?: string;
  };
};

export const updateTeam = async ({ userId, teamId, data }: UpdateTeamOptions): Promise<void> => {
  try {
    // An undefined `url` filter would match every team, so without this guard a name-only update would
    // match any other team and always be rejected.
    if (data.url) {
      const foundTeamWithUrl = await db.query.teams.findFirst({
        where: and(eq(teams.url, data.url), ne(teams.id, teamId)),
      });

      const foundOrganisationWithUrl = await db.query.organisations.findFirst({
        where: eq(organisations.url, data.url),
      });

      if (foundTeamWithUrl || foundOrganisationWithUrl) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: 'Team URL already exists.',
        });
      }
    }

    const updatedTeams = await db
      .update(teams)
      .set({
        url: data.url,
        name: data.name,
      })
      .where(
        buildTeamAccessCondition(teams, {
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
      )
      .returning({ id: teams.id });

    if (updatedTeams.length === 0) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Team not found',
      });
    }
  } catch (error) {
    logger.error(error);

    if (isUniqueViolation(error)) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: 'Team URL already exists.',
      });
    }

    throw error;
  }
};
