import { INTERNAL_CLAIM_ID } from "@graffiti/lib/types/subscription";
import { generateDatabaseId, prefixedId } from "@graffiti/lib/universal/id";
import { generateDefaultTeamSettings } from "@graffiti/lib/utils/teams";
import { eq } from "drizzle-orm";

import { db } from "../src/client";
import { TeamMemberRole, TeamType } from "../src/enums";
import {
  subscriptionClaims,
  teamAuthenticationPortals,
  teamClaims,
  teamGlobalSettings,
  teamMembers,
  teams,
} from "../src/schema";
import { assertFound } from "./utils";

type InsertSeedTeamOptions = {
  ownerUserId: number;
  name?: string;
  url?: string;
  type?: TeamType;
  claimId?: INTERNAL_CLAIM_ID;
};

/**
 * A team as `createTeam` makes one: default settings, a claim copied from a subscription claim, an
 * authentication portal, and the owner as an ADMIN member. Written directly so seeding skips the
 * admin rules.
 */
export const insertSeedTeam = async ({
  ownerUserId,
  name = "Personal Team",
  url = prefixedId("personal"),
  type = TeamType.PERSONAL,
  claimId = INTERNAL_CLAIM_ID.FREE,
}: InsertSeedTeamOptions) => {
  const subscriptionClaim = assertFound(
    await db.query.subscriptionClaims.findFirst({
      where: eq(subscriptionClaims.id, claimId),
    }),
    "subscription claim",
  );

  return await db.transaction(async (tx) => {
    const [settings] = await tx
      .insert(teamGlobalSettings)
      .values({
        ...generateDefaultTeamSettings(),
        id: generateDatabaseId("team_setting"),
      })
      .returning();

    const [teamClaim] = await tx
      .insert(teamClaims)
      .values({
        id: generateDatabaseId("team_claim"),
        originalSubscriptionClaimId: subscriptionClaim.id,
        flags: {
          ...subscriptionClaim.flags,
        },
        envelopeItemCount: subscriptionClaim.envelopeItemCount,
        recipientCount: subscriptionClaim.recipientCount,
        envelopeContentCount: subscriptionClaim.envelopeContentCount,
        envelopeContentImageCount: subscriptionClaim.envelopeContentImageCount,
        memberCount: subscriptionClaim.memberCount,
        documentRateLimits: subscriptionClaim.documentRateLimits,
        documentQuota: subscriptionClaim.documentQuota,
        emailRateLimits: subscriptionClaim.emailRateLimits,
        emailQuota: subscriptionClaim.emailQuota,
        apiRateLimits: subscriptionClaim.apiRateLimits,
        apiQuota: subscriptionClaim.apiQuota,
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
        teamClaimId: teamClaim.id,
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
