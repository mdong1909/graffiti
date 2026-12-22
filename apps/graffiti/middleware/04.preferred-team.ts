import { PREFERRED_TEAM_URL_COOKIE } from "@graffiti/shared/constants/cookies.ts";
import { defineMiddleware } from "void";

import { readCookie, serializePreferredTeamCookie } from "../src/server/cookies";
import { getTeamUrlFromPath } from "../src/server/sections";

// Visiting a team's page makes it the team the next visit to `/` opens.
export default defineMiddleware(async (c, next) => {
  await next();

  const teamUrl = c.req.method === "GET" && c.res.ok ? getTeamUrlFromPath(c.req.path) : null;

  if (teamUrl && teamUrl !== readCookie(c.req.header("cookie"), PREFERRED_TEAM_URL_COOKIE)) {
    c.header("Set-Cookie", serializePreferredTeamCookie(teamUrl), {
      append: true,
    });
  }
});
