import { eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  accounts,
  teamAuthenticationPortals,
  teamGlobalSettings,
  teams,
} from "../../../db/schema/index";
import { orphanEnvelopes } from "../envelope/orphan-envelopes";
import { deleteTeamSsoProvider } from "./team-sso-provider";

export type DeleteTeamDataOptions = {
  team: {
    id: number;
    teamGlobalSettingsId: string;
    teamAuthenticationPortalId: string;
  };
};

/**
 * Fully tears down a team: its sent and completed envelopes move to the deleted account service account, then
 * the team, its SSO provider and the accounts linked through it, its settings and portal are deleted.
 *
 * Authorization must be handled by the caller. This is shared by team deletion, the admin delete-team job and
 * account deletion.
 */
export const deleteTeamData = async ({ team }: DeleteTeamDataOptions) => {
  await orphanEnvelopes({ teamId: team.id });

  await db.transaction(async (tx) => {
    const ssoProviderIds = await deleteTeamSsoProvider(tx, team.id);

    if (ssoProviderIds.length > 0) {
      await tx.delete(accounts).where(inArray(accounts.providerId, ssoProviderIds));
    }

    await tx.delete(teams).where(eq(teams.id, team.id));

    // The team references these one-to-one, so they go once the team row is gone.
    await tx.delete(teamGlobalSettings).where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
    await tx
      .delete(teamAuthenticationPortals)
      .where(eq(teamAuthenticationPortals.id, team.teamAuthenticationPortalId));
  });
};
