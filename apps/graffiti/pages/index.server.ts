import { PREFERRED_TEAM_URL_COOKIE } from "@graffiti/lib/constants/cookies";
import { getTeams } from "@graffiti/lib/server-only/team/get-teams";
import { defineHandler } from "void";
import { getUser } from "void/auth";

import { toHref } from "~/client/href";

import { readCookie } from "../src/server/cookies";
import { getLandingPath } from "../src/server/landing-path";

export const loader = defineHandler(async (c) => {
  const user = getUser();

  if (!user) {
    return c.redirect("/signin");
  }

  const preferredTeamUrl = readCookie(c.req.header("cookie"), PREFERRED_TEAM_URL_COOKIE);
  const teams = await getTeams({ userId: Number(user.id) });

  return c.redirect(toHref(getLandingPath({ teams, preferredTeamUrl })));
});
