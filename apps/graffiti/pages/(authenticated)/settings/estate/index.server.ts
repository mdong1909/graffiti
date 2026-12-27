import { db } from "@db/client";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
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
import { ESTATE_SETTINGS_PERMISSIONS } from "../../../../src/shared/estate-settings";
import { parseTeamTableSearchParams } from "../../../../src/shared/team-table-search-params";
import { tagSettingsRequest } from "../../../../src/tools/files/views";
import { mapRequest } from "../../../../src/tools/map/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({
  title: "Estate settings",
}));

export const loader = defineHandler(async (c) => {
  const { team } = await requirePermission(c, ESTATE_SETTINGS_PERMISSIONS);

  const canManageCategories = hasPermission(team.access, "files.manage");

  // An agent who isn't an admin gets the categories and nothing else of the estate's.
  if (!hasPermission(team.access, "estate.manage")) {
    return {
      ...(await loadFatePage(c, (fate) => fate.request(tagSettingsRequest()))),
      estateId: team.id,
      canManageEstate: false,
      canManageCategories,
      teamEmail: null,
      emailVerification: null,
    };
  }

  const [page, teamWithEmail] = await Promise.all([
    loadFatePage(c, (fate) =>
      Promise.all([
        fate.request(teamSettingsRequest()),
        canManageCategories ? fate.request(tagSettingsRequest()) : null,
        hasPermission(team.access, "map.manage") ? fate.request(mapRequest()) : null,
        fate.request(teamWithMembersRequest()),
        fate.request(adminUsersRequest(INITIAL_PEOPLE_FILTERS)),
        // The default recipients picker.
        fate.request(
          teamMembersRequest({
            estateId: team.id,
            query: "",
            page: 1,
            perPage: 100,
          }),
        ),
        fate.request(
          teamMemberInvitesRequest({
            estateId: team.id,
            ...parseTeamTableSearchParams(c.req.query()),
            status: EstateMemberInviteStatus.PENDING,
          }),
        ),
      ]),
    ),
    db.query.estates.findFirst({
      where: (estates, { eq }) => eq(estates.id, team.id),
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
    estateId: team.id,
    canManageEstate: true,
    canManageCategories,
    teamEmail: teamWithEmail?.teamEmail ?? null,
    emailVerification: teamWithEmail?.emailVerification ?? null,
  };
});
