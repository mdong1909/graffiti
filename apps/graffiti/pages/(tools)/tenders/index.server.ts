import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { getEstateTimeZone } from "../../../src/server/team/get-estate-time-zone";
import { tendersPageRequests } from "../../../src/tools/tenders/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Tenders" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "tenders.view");

  return {
    ...(await loadFatePage(c, (fate) => tendersPageRequests.load(fate))),
    timeZone: await getEstateTimeZone(team.id),
    renderedAt: Date.now(),
  };
});
