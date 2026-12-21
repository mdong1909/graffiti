import { db } from '@graffiti/db/node';
import { teams } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { extractDerivedTeamSettings } from '@graffiti/lib/utils/teams';
import { eq } from 'drizzle-orm';

/** A team's settings after the organisation's values are applied to everything the team inherits. */
export const getTeamSettings = async ({ teamId }: { teamId: number }) => {
  const team = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        organisation: {
          with: {
            organisationGlobalSettings: true,
          },
        },
        teamGlobalSettings: true,
      },
    }),
    'team',
  );

  const organisationSettings = team.organisation.organisationGlobalSettings;
  const teamSettings = team.teamGlobalSettings;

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
