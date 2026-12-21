import { formatDocumentsPath } from '@graffiti/lib/utils/teams';

/**
 * Where `/` sends a signed-in user: the team they last visited if they still belong to it, else
 * their first team, else the organisations page so they can create or join one.
 */
export const getLandingPath = ({
  teams,
  preferredTeamUrl,
}: {
  teams: Array<{ url: string }>;
  preferredTeamUrl: string | null;
}) => {
  const currentTeam = teams.find((team) => team.url === preferredTeamUrl) ?? teams.at(0);

  if (!currentTeam) {
    return '/settings/organisations';
  }

  return formatDocumentsPath(currentTeam.url);
};
