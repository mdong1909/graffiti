import { db } from '@graffiti/db';
import { isUniqueViolation } from '@graffiti/db/errors';
import { organisations, teams, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { and, eq, ne } from 'drizzle-orm';

import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';
import { logger } from '../../utils/logger';
import { buildTeamAccessCondition } from './team-access';

export type UpdateTeamOptions = {
  userId: number;
  teamId: number;
  data: {
    name?: string;
    url?: string;
  };
  requestMetadata?: ApiRequestMetadata;
};

export const updateTeam = async ({ userId, teamId, data, requestMetadata }: UpdateTeamOptions): Promise<void> => {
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

    if (data.name) {
      await assertAdminRulesAllowRename({
        userId,
        teamId,
        name: data.name,
        url: data.url,
        requestMetadata,
      });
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

type AssertAdminRulesAllowRenameOptions = {
  userId: number;
  teamId: number;
  name: string;
  url?: string;
  requestMetadata?: ApiRequestMetadata;
};

const assertAdminRulesAllowRename = async ({
  userId,
  teamId,
  name,
  url,
  requestMetadata,
}: AssertAdminRulesAllowRenameOptions) => {
  // Same permission filter as the update, so rules never run for someone who can't rename the team.
  // When nothing is found, the update rejects the request.
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
      }),
    columns: {
      name: true,
      url: true,
    },
    with: {
      organisation: {
        columns: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!team || team.name === name) {
    return;
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      twoFactorEnabled: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User not found.',
    });
  }

  const adminRuleEngine = new AdminRuleEngine({
    requestMetadata: requestMetadata?.requestMetadata,
    requestSource: requestMetadata?.source,
  });

  await adminRuleEngine.runAndAssert({
    trigger: 'TEAM_NAME_CHANGED',
    user,
    organisation: team.organisation,
    team,
    newName: name,
    newUrl: url ?? team.url,
  });
};
