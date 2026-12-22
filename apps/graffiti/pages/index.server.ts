import { defineHandler } from "void";
import { getUser } from "void/auth";

import { toHref } from "~/client/url/href";
import { getActiveMembership } from "~/server/team/get-active-team";

import { getLandingPath } from "../src/server/landing-path";

export const loader = defineHandler(async (c) => {
  const user = getUser();

  if (!user) {
    return c.redirect("/signin");
  }

  const membership = await getActiveMembership(Number(user.id));

  return c.redirect(toHref(getLandingPath(membership?.role ?? null)));
});
