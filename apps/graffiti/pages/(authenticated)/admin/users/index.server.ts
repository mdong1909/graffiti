import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import {
  ADMIN_USERS_URL_FILTERS,
  adminUsersRequest,
  toAdminUsersFilters,
} from "../../../../src/client/admin/users-views";
import { parseUrlFilters } from "../../../../src/client/url/use-url-filters";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requireAdmin } from "../../../../src/server/require-admin";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Manage users" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const filters = toAdminUsersFilters(
    parseUrlFilters(ADMIN_USERS_URL_FILTERS, new URL(c.req.url).searchParams),
  );

  return await loadFatePage(c, (fate) => fate.request(adminUsersRequest(filters)));
});
