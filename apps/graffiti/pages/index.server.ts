import { getTeams } from "@graffiti/lib/server-only/team/get-teams";
import { defineHandler } from "void";

import { toHref } from "~/client/href";

import { getLandingPath } from "../src/server/landing-path";
import { getCurrentUser } from "../src/server/request-state";

export const loader = defineHandler(async (c) => {
  const { user, preferredTeamUrl } = getCurrentUser();

  if (!user) {
    return c.redirect("/signin");
  }

  const teams = await getTeams({ userId: Number(user.id) });

  return c.redirect(toHref(getLandingPath({ teams, preferredTeamUrl })));
});
