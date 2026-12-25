import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { tendersPageRequests } from "../../../src/tools/tenders/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Tenders" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "tenders.view");

  return await loadFatePage(c, (fate) => tendersPageRequests.load(fate));
});
