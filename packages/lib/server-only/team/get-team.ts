import { db } from '@graffiti/db';
import { and, eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { extractDerivedTeamSettings, getHighestTeamRoleInGroup } from '../../utils/teams';
import { buildTeamAccessCondition, buildUserInOrganisationGroupCondition } from './team-access';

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
 * Get a team by its ID or URL.
 */
export const getTeam = async ({ teamReference, userId }: { teamReference: number | string; userId: number }) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      and(
        buildTeamAccessCondition(team, { teamId: undefined, userId }),
        typeof teamReference === 'number' ? eq(team.id, teamReference) : undefined,
        typeof teamReference === 'string' ? eq(team.url, teamReference) : undefined,
      ),
    with: {
      teamEmail: true,
      teamGroups: {
        where: (teamGroup) => buildUserInOrganisationGroupCondition(teamGroup.organisationGroupId, userId),
      },
      teamGlobalSettings: true,
      organisation: {
        with: {
          organisationGlobalSettings: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  const organisationSettings = team.organisation.organisationGlobalSettings;
  const teamSettings = team.teamGlobalSettings;

  return {
    ...team,
    currentTeamRole: getHighestTeamRoleInGroup(team.teamGroups),
    teamSettings,
    derivedSettings: extractDerivedTeamSettings(organisationSettings, teamSettings),
  };
};
