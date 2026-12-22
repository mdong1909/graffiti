import { PREFERRED_TEAM_URL_COOKIE } from "@graffiti/shared/constants/cookies.ts";
import { defineHandler } from "void";
import { getUser } from "void/auth";

import { toHref } from "~/client/url/href";
import { getTeams } from "~/server/team/get-teams";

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
