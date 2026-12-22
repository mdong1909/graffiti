import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamWithMembersRequest } from "../../../src/client/team/views";
import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requirePermission } from "../../../src/server/require-permission";
import { parseDocumentsSearchParams } from "../../../src/tools/esignature/documents/list/documents-search-params";
import { documentsRequest } from "../../../src/tools/esignature/documents/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Documents" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "esignature.view");

  const filters = parseDocumentsSearchParams(new URL(c.req.url).searchParams);

  // The sender filter reads the team's members, so the snapshot must hold them too.
  const page = await loadFatePage(c, (fate) =>
    Promise.all([fate.request(documentsRequest(filters)), fate.request(teamWithMembersRequest())]),
  );

  return page;
});
