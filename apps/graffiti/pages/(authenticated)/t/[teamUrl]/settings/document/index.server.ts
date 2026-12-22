import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamMembersRequest, teamSettingsRequest } from "../../../../../../src/client/team/views";
import { loadFatePage } from "../../../../../../src/server/fate/page-reads";
import { requireTeamSettingsAccess } from "../../../../../../src/server/team-settings-access";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  // The default recipients picker reads the team's members while the page renders on the server.
  const page = await loadFatePage(c, (fate) =>
    Promise.all([
      fate.request(teamSettingsRequest(team.url)),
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

  return {
    ...page,
    teamUrl: team.url,
  };
});

export const head = defineHead(() => ({
  title: "Document Preferences",
}));
