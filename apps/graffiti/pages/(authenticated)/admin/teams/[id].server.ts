import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { adminTeamRequest } from "../../../../src/client/admin/teams-views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Manage team" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const teamId = Number(c.req.param("id"));

  const page = await loadFatePage(c, (fate) => fate.request(adminTeamRequest(teamId)));

  return {
    ...page,
    teamId,
  };
});
