import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { vendorsPageRequests } from "../../../src/tools/vendors/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Vendors" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "vendors.view");

  return await loadFatePage(c, (fate) => vendorsPageRequests.load(fate));
});
