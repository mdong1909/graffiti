import { generateDatabaseId, prefixedId } from "@graffiti/shared/id.ts";
import { TeamMemberRole, TeamType } from "@graffiti/shared/records/enums.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";

import { db } from "../client";
import { teamGlobalSettings, teamMembers, teams } from "../schema/index";

type InsertSeedTeamOptions = {
  ownerUserId: number;
  name?: string;
  url?: string;
  type?: TeamType;
};

/**
 * A team as `createTeam` makes one: default settings and the owner as an ADMIN member. Written directly so seeding skips the admin rules.
 */
export const insertSeedTeam = async ({
  ownerUserId,
  name = "Personal Team",
  url = prefixedId("personal"),
  type = TeamType.PERSONAL,
}: InsertSeedTeamOptions) => {
  return await db.transaction(async (tx) => {
    const [settings] = await tx
      .insert(teamGlobalSettings)
      .values({
        ...generateDefaultTeamSettings(),
        id: generateDatabaseId("team_setting"),
      })
      .returning();

    const [team] = await tx
      .insert(teams)
      .values({
        type,
        name,
        url,
        ownerUserId,
        teamGlobalSettingsId: settings.id,
      })
      .returning();

    await tx.insert(teamMembers).values({
      id: generateDatabaseId("member"),
      role: TeamMemberRole.ADMIN,
      userId: ownerUserId,
      teamId: team.id,
    });

    return team;
  });
};
