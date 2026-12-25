import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { peoplePageRequests } from "../../../src/tools/people/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "People" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "estate.view");

  return await loadFatePage(c, (fate) => peoplePageRequests.load(fate));
});
