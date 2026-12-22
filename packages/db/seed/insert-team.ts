import { generateDatabaseId, prefixedId } from "@graffiti/lib/universal/id";
import { generateDefaultTeamSettings } from "@graffiti/lib/utils/teams";

import { db } from "../src/client";
import { TeamMemberRole, TeamType } from "../src/enums";
import { teamAuthenticationPortals, teamGlobalSettings, teamMembers, teams } from "../src/schema";

type InsertSeedTeamOptions = {
  ownerUserId: number;
  name?: string;
  url?: string;
  type?: TeamType;
};

/**
 * A team as `createTeam` makes one: default settings, an authentication portal, and the owner as
 * an ADMIN member. Written directly so seeding skips the admin rules.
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

    const [authenticationPortal] = await tx
      .insert(teamAuthenticationPortals)
      .values({
        id: generateDatabaseId("team_sso"),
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
        teamAuthenticationPortalId: authenticationPortal.id,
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
