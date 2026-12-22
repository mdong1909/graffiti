import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamGlobalSettings, teams } from "../../../db/schema/index";
import { orphanEnvelopes } from "../../tools/esignature/documents/orphan-envelopes.server";

export type DeleteTeamDataOptions = {
  team: {
    id: number;
    teamGlobalSettingsId: string;
  };
};

/**
 * Fully tears down a team: its sent and completed envelopes move to the deleted account service account, then
 * the team and its settings are deleted.
 *
 * Authorization must be handled by the caller. This is shared by team deletion, the admin delete-team job and
 * account deletion.
 */
export const deleteTeamData = async ({ team }: DeleteTeamDataOptions) => {
  await orphanEnvelopes({ teamId: team.id });

  await db.transaction(async (tx) => {
    await tx.delete(teams).where(eq(teams.id, team.id));

    // The team references its settings one-to-one, so they go once the team row is gone.
    await tx.delete(teamGlobalSettings).where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
  });
};
