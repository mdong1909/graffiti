import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamMembersRequest, teamSettingsRequest } from "../../../../src/client/team/views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "estate.manage");

  // The default recipients picker reads the team's members while the page renders on the server.
  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(teamSettingsRequest()),
      fate.request(
        teamMembersRequest({
          teamId: team.id,
          query: "",
          page: 1,
          perPage: 100,
        }),
      ),
    ]),
  );

  return page;
});

export const head = defineHead(() => ({
  title: "Document Preferences",
}));
