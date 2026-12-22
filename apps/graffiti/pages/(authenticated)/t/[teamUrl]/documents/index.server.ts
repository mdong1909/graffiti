import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamWithMembersRequest } from "../../../../../src/client/team/views";
import { loadFatePage } from "../../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../../src/server/require-session";
import { parseDocumentsSearchParams } from "../../../../../src/tools/esignature/documents/list/documents-search-params";
import { documentsRequest } from "../../../../../src/tools/esignature/documents/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Documents" }));

export const loader = defineHandler(async (c) => {
  requireSession(c);

  const teamUrl = c.req.param("teamUrl") ?? "";
  const filters = parseDocumentsSearchParams(new URL(c.req.url).searchParams);

  // The sender filter reads the team's members, so the snapshot must hold them too.
  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(documentsRequest(teamUrl, filters)),
      fate.request(teamWithMembersRequest(teamUrl)),
    ]),
  );

  return {
    ...page,
    teamUrl,
  };
});
