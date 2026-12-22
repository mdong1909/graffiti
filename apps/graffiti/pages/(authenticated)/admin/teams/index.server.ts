import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import {
  adminTeamsRequest,
  parsePagingSearchParams,
} from "../../../../src/client/admin/teams-views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Manage teams" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const filters = parsePagingSearchParams(new URL(c.req.url).searchParams);

  return await loadFatePage(c, (fate) => fate.request(adminTeamsRequest(filters)));
});
