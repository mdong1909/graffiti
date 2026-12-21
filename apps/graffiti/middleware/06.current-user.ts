import { PREFERRED_TEAM_URL_COOKIE } from '@graffiti/lib/constants/cookies';
import { ZTeamUrlSchema } from '@graffiti/trpc/server/team-router/schema';
import { defineMiddleware } from 'void';
import { getUser } from 'void/auth';

import { readCookie, serializePreferredTeamCookie } from '../src/server/cookies';
import { setCurrentUser } from '../src/server/request-state';
import { getTeamUrlFromPath } from '../src/server/sections';

export default defineMiddleware(async (c, next) => {
  const cookieValue = readCookie(c.req.header('cookie'), PREFERRED_TEAM_URL_COOKIE);
  const preferredTeamUrl = ZTeamUrlSchema.safeParse(cookieValue);

  setCurrentUser({
    user: getUser(),
    preferredTeamUrl: preferredTeamUrl.success ? preferredTeamUrl.data : null,
  });

  await next();

  // Visiting a team's page makes it the team the next visit to `/` opens.
  const teamUrl = c.req.method === 'GET' && c.res.ok ? getTeamUrlFromPath(c.req.path) : null;

  if (teamUrl && teamUrl !== cookieValue) {
    c.header('Set-Cookie', serializePreferredTeamCookie(teamUrl), {
      append: true,
    });
  }
});
