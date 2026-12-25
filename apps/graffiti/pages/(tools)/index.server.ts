import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { toHref } from "../../src/client/url/href";
import { parseUrlFilters } from "../../src/client/url/use-url-filters";
import { loadFatePage } from "../../src/server/fate/page-reads";
import { requireSession } from "../../src/server/require-session";
import { getActiveMembership } from "../../src/server/team/get-active-team";
import { getEstateTimeZone } from "../../src/server/team/get-estate-time-zone";
import { FEED_URL_FILTERS } from "../../src/tools/feed/filters";
import { feedRequest } from "../../src/tools/feed/views";
import { formatSearchPath, SEARCH_PARAM } from "../../src/tools/files/paths";
import { filesRequest } from "../../src/tools/files/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Home" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);
  const membership = await getActiveMembership(user.id);

  // Every role may see home. Without a membership it is empty, and the settings show invitations waiting.
  if (!membership) {
    return c.redirect("/settings");
  }

  const { searchParams } = new URL(c.req.url);
  const words = searchParams.get(SEARCH_PARAM);

  // The files were at this address, so a search saved then still names it.
  if (words) {
    return c.redirect(toHref(formatSearchPath(words)));
  }

  const filters = parseUrlFilters(FEED_URL_FILTERS, searchParams);

  return {
    ...(await loadFatePage(c, (fate) =>
      Promise.all([fate.request(feedRequest(filters)), fate.request(filesRequest())]),
    )),
    timeZone: await getEstateTimeZone(membership.teamId),
    renderedAt: Date.now(),
  };
});
