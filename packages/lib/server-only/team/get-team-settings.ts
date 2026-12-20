import { db } from '@graffiti/db';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { extractDerivedTeamSettings } from '../../utils/teams';
import { buildTeamAccessCondition } from './team-access';

export type GetTeamSettingsOptions = {
  userId?: number;
  teamId: number;
};

/**
 * You must provide userId if you want to validate whether the user can access the team settings.
 */
export const getTeamSettings = async ({ userId, teamId }: GetTeamSettingsOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team, { eq }) =>
      userId !== undefined ? buildTeamAccessCondition(team, { teamId, userId }) : eq(team.id, teamId),
    with: {
      organisation: {
        with: {
          organisationGlobalSettings: true,
        },
      },
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  const organisationSettings = team.organisation.organisationGlobalSettings;
  const teamSettings = team.teamGlobalSettings;

  // Override branding settings if inherit is enabled.
  if (teamSettings.brandingEnabled === null) {
    teamSettings.brandingEnabled = organisationSettings.brandingEnabled;
    teamSettings.brandingLogo = organisationSettings.brandingLogo;
    teamSettings.brandingUrl = organisationSettings.brandingUrl;
    teamSettings.brandingCompanyDetails = organisationSettings.brandingCompanyDetails;
    teamSettings.brandingColors = organisationSettings.brandingColors;
    teamSettings.brandingCss = organisationSettings.brandingCss;
  }

  return extractDerivedTeamSettings(organisationSettings, teamSettings);
};
