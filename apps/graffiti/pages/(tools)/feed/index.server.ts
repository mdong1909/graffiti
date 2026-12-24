import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { parseUrlFilters } from "../../../src/client/url/use-url-filters";
import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { getEstateTimeZone } from "../../../src/server/team/get-estate-time-zone";
import { FEED_URL_FILTERS } from "../../../src/tools/feed/filters";
import { feedRequest } from "../../../src/tools/feed/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Feed" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "feed.view");
  const filters = parseUrlFilters(FEED_URL_FILTERS, new URL(c.req.url).searchParams);

  return {
    ...(await loadFatePage(c, (fate) => fate.request(feedRequest(filters)))),
    timeZone: await getEstateTimeZone(team.id),
    renderedAt: Date.now(),
  };
});
