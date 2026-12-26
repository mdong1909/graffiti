import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { toHref } from "../../src/client/url/href";
import { loadFatePage } from "../../src/server/fate/page-reads";
import { getPageTeam } from "../../src/server/request-state";
import { requireSession } from "../../src/server/require-session";
import { homePageRequests } from "../../src/tools/feed/views";
import { formatSearchPath, OPEN_FILE_PARAM, SEARCH_PARAM } from "../../src/tools/files/paths";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Home" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);
  const team = await getPageTeam(user.id);

  // Every role may see home. Without a membership it is empty, and the settings show invitations waiting.
  if (!team) {
    return c.redirect("/settings");
  }

  const { searchParams } = new URL(c.req.url);
  const words = searchParams.get(SEARCH_PARAM);

  // The files were at this address, so a search saved then still names it.
  if (words) {
    return c.redirect(toHref(formatSearchPath(words)));
  }

  return await loadFatePage(c, (fate) =>
    homePageRequests.load(fate, searchParams.get(OPEN_FILE_PARAM) ?? undefined),
  );
});
