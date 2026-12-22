import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { adminUnsealedDocumentsRequest } from "../../../../src/client/admin/documents-views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requireAdmin } from "../../../../src/server/require-admin";
import { parseAdminDocumentsSearchParams } from "../../../../src/shared/admin-documents-search-params";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Unsealed Documents" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  return await loadFatePage(c, (fate) =>
    fate.request(
      adminUnsealedDocumentsRequest(
        parseAdminDocumentsSearchParams(new URL(c.req.url).searchParams),
      ),
    ),
  );
});
