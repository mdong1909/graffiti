import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { UserAuthMethod } from "@graffiti/shared/types/user-auth-method.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import {
  teamInvitationsRequest,
  teamsRequest,
  viewerTeamEmailRequest,
} from "../../../src/client/team/views";
import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requireSession } from "../../../src/server/require-session";
import { getPasswordChangedAt } from "../../../src/server/user/get-password-changed-at";
import { getUserAuthMethods } from "../../../src/server/user/get-user-auth-methods";
import { parseTeamTableSearchParams } from "../../../src/shared/team-table-search-params";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({
  title: "Your settings",
}));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const [page, authMethods, passwordChangedAt] = await Promise.all([
    loadFatePage(
      c,
      async (fate) =>
        await Promise.all([
          fate.request(teamsRequest(parseTeamTableSearchParams(c.req.query()))),
          fate.request(teamInvitationsRequest(TeamMemberInviteStatus.PENDING)),
          fate.request(viewerTeamEmailRequest()),
        ]),
    ),
    getUserAuthMethods({ userId: user.id }),
    getPasswordChangedAt(user.id),
  ]);

  return {
    ...page,
    userId: user.id,
    hasPassword: authMethods.includes(UserAuthMethod.PASSWORD),
    passwordChangedAt,
  };
});
