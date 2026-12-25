import { db } from "@db/client";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import {
  adminUsersRequest,
  INITIAL_PEOPLE_FILTERS,
} from "../../../../src/client/team/people-views";
import {
  teamMemberInvitesRequest,
  teamMembersRequest,
  teamSettingsRequest,
  teamWithMembersRequest,
} from "../../../../src/client/team/views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";
import { parseTeamTableSearchParams } from "../../../../src/shared/team-table-search-params";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({
  title: "Team settings",
}));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, "estate.manage");

  const [page, teamWithEmail] = await Promise.all([
    loadFatePage(c, (fate) =>
      Promise.all([
        fate.request(teamSettingsRequest()),
        fate.request(teamWithMembersRequest()),
        fate.request(adminUsersRequest(INITIAL_PEOPLE_FILTERS)),
        // The default recipients picker.
        fate.request(
          teamMembersRequest({
            teamId: team.id,
            query: "",
            page: 1,
            perPage: 100,
          }),
        ),
        fate.request(
          teamMemberInvitesRequest({
            teamId: team.id,
            ...parseTeamTableSearchParams(c.req.query()),
            status: TeamMemberInviteStatus.PENDING,
          }),
        ),
      ]),
    ),
    db.query.teams.findFirst({
      where: (teams, { eq }) => eq(teams.id, team.id),
      with: {
        teamEmail: {
          columns: {
            email: true,
            name: true,
          },
        },
        emailVerification: {
          columns: {
            email: true,
            name: true,
            expiresAt: true,
          },
        },
      },
    }),
  ]);

  return {
    ...page,
    teamId: team.id,
    teamEmail: teamWithEmail?.teamEmail ?? null,
    emailVerification: teamWithEmail?.emailVerification ?? null,
  };
});
