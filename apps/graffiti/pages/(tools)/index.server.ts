import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { toHref } from "../../src/client/url/href";
import { loadFatePage } from "../../src/server/fate/page-reads";
import { getPageTeam } from "../../src/server/request-state";
import { requireSession } from "../../src/server/require-session";
import { homePageRequests, readHomeAddress } from "../../src/tools/feed/views";
import { formatSearchPath, SEARCH_PARAM } from "../../src/tools/files/paths";
import { ISSUES_PATH } from "../../src/tools/issues/paths";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Home" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);
  const team = await getPageTeam(user.id);

  // Without a membership home is empty, and the settings show invitations waiting.
  if (!team) {
    return c.redirect("/settings");
  }

  // A contractor's work is their issues. Every page they may not open sends them here.
  if (!hasPermission(team.access, "feed.view")) {
    return c.redirect(ISSUES_PATH);
  }

  const { searchParams } = new URL(c.req.url);
  const words = searchParams.get(SEARCH_PARAM);

  // The files were at this address, so a search saved then still names it.
  if (words) {
    return c.redirect(toHref(formatSearchPath(words)));
  }

  return await loadFatePage(c, (fate) =>
    homePageRequests.load(fate, readHomeAddress(searchParams)),
  );
});
