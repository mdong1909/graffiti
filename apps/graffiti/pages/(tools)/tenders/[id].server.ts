import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { getEstateTimeZone } from "../../../src/server/team/get-estate-time-zone";
import { tenderPageRequests } from "../../../src/tools/tenders/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Tender" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "tenders.view");
  const id = c.req.param("id") ?? "";

  return {
    ...(await loadFatePage(c, (fate) => tenderPageRequests.load(fate, id))),
    id,
    timeZone: await getEstateTimeZone(team.id),
    renderedAt: Date.now(),
  };
});
