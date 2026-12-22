import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { defineHandler } from "void";

import { toHref } from "~/client/url/href";

import { requireSession } from "../../../../src/server/require-session";

export const loader = defineHandler((c) => {
  requireSession(c);

  const teamUrl = c.req.param("teamUrl");

  if (!teamUrl) {
    return c.notFound();
  }

  return c.redirect(toHref(formatDocumentsPath(teamUrl)));
});
