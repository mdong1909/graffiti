import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { getEstateTimeZone } from "../../../src/server/team/get-estate-time-zone";
import { equipmentPageRequests } from "../../../src/tools/equipment/views";
import { getDay } from "../../../src/tools/files/file-status";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Equipment" }));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "equipment.view");

  return {
    ...(await loadFatePage(c, (fate) => equipmentPageRequests.load(fate))),
    today: getDay(new Date(), await getEstateTimeZone(team.id)),
  };
});
