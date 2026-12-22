import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { adminUserRequest, adminUserTeamsRequest } from "../../../../src/client/admin/users-views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Manage user" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const userId = Number(c.req.param("id"));

  // The same page of teams the table on the page asks for, or a full page load has nothing to draw it from.
  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(c.req.query());

  const fatePage = await loadFatePage(c, async (fate) => {
    await Promise.all([
      fate.request(adminUserRequest(userId)),
      fate.request(
        adminUserTeamsRequest({
          userId,
          query,
          page,
          perPage,
        }),
      ),
    ]);
  });

  return {
    ...fatePage,
    userId,
  };
});
