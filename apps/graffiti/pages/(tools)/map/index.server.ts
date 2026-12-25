import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { mapPageRequests } from "../../../src/tools/map/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Map" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "map.view");

  return await loadFatePage(c, (fate) => mapPageRequests.load(fate));
});
