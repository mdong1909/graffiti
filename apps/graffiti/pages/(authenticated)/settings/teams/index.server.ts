import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamInvitationsRequest, teamsRequest } from "../../../../src/client/team/views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../src/server/require-session";
import { parseTeamTableSearchParams } from "../../../../src/shared/team-table-search-params";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({
  title: "Teams",
}));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const page = await loadFatePage(
    c,
    async (fate) =>
      await Promise.all([
        fate.request(teamsRequest(parseTeamTableSearchParams(c.req.query()))),
        fate.request(teamInvitationsRequest(TeamMemberInviteStatus.PENDING)),
      ]),
  );

  return {
    ...page,
    userId: user.id,
  };
});
