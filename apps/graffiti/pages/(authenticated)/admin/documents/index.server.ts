import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { adminDocumentsRequest } from "../../../../src/client/admin/documents-views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";
import { parseAdminDocumentsSearchParams } from "../../../../src/shared/admin-documents-search-params";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Manage documents" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const searchParams = new URL(c.req.url).searchParams;

  return await loadFatePage(c, (fate) =>
    fate.request(
      adminDocumentsRequest({
        query: searchParams.get("term") || undefined,
        ...parseAdminDocumentsSearchParams(searchParams),
      }),
    ),
  );
});
