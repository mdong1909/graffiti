import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { getEstateTimeZone } from "../../../src/server/team/get-estate-time-zone";
import { issuesPageRequests } from "../../../src/tools/issues/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Issues" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "issues.view");

  return {
    ...(await loadFatePage(c, (fate) => issuesPageRequests.load(fate))),
    timeZone: await getEstateTimeZone(team.id),
    renderedAt: Date.now(),
  };
});
