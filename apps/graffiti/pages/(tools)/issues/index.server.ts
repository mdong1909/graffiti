import { SEE_ISSUES } from "@graffiti/shared/constants/permissions.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { issuesPageRequests } from "../../../src/tools/issues/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Issues" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, SEE_ISSUES);

  return await loadFatePage(c, (fate) => issuesPageRequests.load(fate));
});
