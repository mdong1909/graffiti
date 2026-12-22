import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { adminUserRequest } from "../../../../src/client/admin/users-views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requireAdmin } from "../../../../src/server/require-admin";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Manage user" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const userId = Number(c.req.param("id"));

  const page = await loadFatePage(c, (fate) => fate.request(adminUserRequest(userId)));

  return {
    ...page,
    userId,
  };
});
