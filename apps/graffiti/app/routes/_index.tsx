import { extractCookieFromHeaders } from '@graffiti/auth/server/lib/utils/cookies';
import { getOptionalSession } from '@graffiti/auth/server/lib/utils/get-session';
import { PREFERRED_TEAM_URL_COOKIE } from '@graffiti/lib/constants/cookies';
import { getTeams } from '@graffiti/lib/server-only/team/get-teams';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { ZTeamUrlSchema } from '@graffiti/trpc/server/team-router/schema';
import { redirect } from 'react-router';

import type { Route } from './+types/_index';

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getOptionalSession(request);

  if (session.isAuthenticated) {
    const teamUrlCookie = extractCookieFromHeaders(PREFERRED_TEAM_URL_COOKIE, request.headers);

    const preferredTeamUrl =
      teamUrlCookie && ZTeamUrlSchema.safeParse(teamUrlCookie).success ? teamUrlCookie : undefined;

    const teams = await getTeams({ userId: session.user.id });

    const currentTeam = teams.find((team) => team.url === preferredTeamUrl) ?? teams.at(0);

    if (!currentTeam) {
      throw redirect('/settings/organisations');
    }

    throw redirect(formatDocumentsPath(currentTeam.url));
  }

  throw redirect('/signin');
}
