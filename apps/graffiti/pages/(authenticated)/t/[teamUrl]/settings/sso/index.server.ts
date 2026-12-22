import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamAuthenticationPortalRequest } from "../../../../../../src/client/team/views";
import { loadFatePage } from "../../../../../../src/server/fate/page-reads";
import { requireTeamSettingsAccess } from "../../../../../../src/server/team-settings-access";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({
  title: "Team SSO Portal",
}));

export const loader = defineHandler(async (c) => {
  const { team } = await requireTeamSettingsAccess(c);

  const page = await loadFatePage(c, (fate) =>
    fate.request(teamAuthenticationPortalRequest(team.url)),
  );

  return {
    ...page,
    teamUrl: team.url,
  };
});
