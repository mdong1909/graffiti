import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { equipmentPageRequests } from "../../../src/tools/equipment/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Equipment" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "equipment.view");

  return await loadFatePage(c, (fate) => equipmentPageRequests.load(fate));
});
