import { db } from "@graffiti/db";
import { TeamMemberRole, TeamType } from "@graffiti/db/enums";
import { isUniqueViolation } from "@graffiti/db/errors";
import type { subscriptionClaims } from "@graffiti/db/schema";
import {
  teamAuthenticationPortals,
  teamClaims,
  teamGlobalSettings,
  teamMembers,
  teams,
} from "@graffiti/db/schema";
import type { SubscriptionClaim } from "@graffiti/db/types";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { INTERNAL_CLAIM_ID } from "../../types/subscription";
import { generateDatabaseId, prefixedId } from "../../universal/id";
import { logger } from "../../utils/logger";
import { generateDefaultTeamSettings } from "../../utils/teams";
import { getSubscriptionClaim } from "../subscription/get-subscription-claim";

export type CreateTeamOptions = {
  /**
   * ID of the user creating the team. They become its owner and an admin member.
   */
  userId: number;

  /**
   * Name of the team to display.
   */
  teamName: string;

  /**
   * Unique URL of the team.
   *
   * Used as the URL path, example: https://example.com/t/{teamUrl}/settings
   */
  teamUrl: string;

  type?: TeamType;

  /**
   * The plan the team's limits are copied from. Defaults to the free plan.
   */
  claim?: Omit<SubscriptionClaim, "createdAt" | "updatedAt">;
};

export const createTeam = async ({
  userId,
  teamName,
  teamUrl,
  type = TeamType.TEAM,
  claim,
}: CreateTeamOptions) => {
  const subscriptionClaim = claim ?? (await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE));

  return await db
    .transaction(async (tx) => {
      const [teamSettings] = await tx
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
          ...createTeamClaimUpsertData(subscriptionClaim),
        })
        .returning();

      const [teamAuthenticationPortal] = await tx
        .insert(teamAuthenticationPortals)
        .values({
          id: generateDatabaseId("team_sso"),
        })
        .returning();

      const [team] = await tx
        .insert(teams)
        .values({
          type,
          name: teamName,
          url: teamUrl,
          ownerUserId: userId,
          teamGlobalSettingsId: teamSettings.id,
          teamClaimId: teamClaim.id,
          teamAuthenticationPortalId: teamAuthenticationPortal.id,
        })
        .returning();

      await tx.insert(teamMembers).values({
        id: generateDatabaseId("member"),
        role: TeamMemberRole.ADMIN,
        userId,
        teamId: team.id,
      });

      return team;
    })
    .catch((error: unknown) => {
      if (isUniqueViolation(error)) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: "Team URL already exists",
        });
      }

      throw error;
    });
};

type CreatePersonalTeamOptions = {
  userId: number;
  teamUrl?: string;
  throwErrorOnTeamCreationFailure?: boolean;
};

/**
 * The team every new account gets, on the free plan.
 */
export const createPersonalTeam = async ({
  userId,
  teamUrl,
  throwErrorOnTeamCreationFailure = false,
}: CreatePersonalTeamOptions) => {
  return await createTeam({
    userId,
    teamName: "Personal Team",
    teamUrl: teamUrl ?? prefixedId("personal"),
    type: TeamType.PERSONAL,
  }).catch((error: unknown) => {
    logger.error(error);

    if (throwErrorOnTeamCreationFailure) {
      throw error;
    }

    return undefined;
  });
};

const createTeamClaimUpsertData = (
  subscriptionClaim: Omit<SubscriptionClaim, "createdAt" | "updatedAt">,
) => {
  // Typed against the insert so adding a claim column is a type error here until it is copied.
  const data: Omit<
    typeof subscriptionClaims.$inferInsert,
    "id" | "createdAt" | "updatedAt" | "locked" | "name"
  > = {
    flags: {
      ...subscriptionClaim.flags,
    },
    envelopeItemCount: subscriptionClaim.envelopeItemCount,
    recipientCount: subscriptionClaim.recipientCount,
    envelopeContentCount: subscriptionClaim.envelopeContentCount,
    envelopeContentImageCount: subscriptionClaim.envelopeContentImageCount,
    memberCount: subscriptionClaim.memberCount,
    documentRateLimits: subscriptionClaim.documentRateLimits ?? [],
    documentQuota: subscriptionClaim.documentQuota,
    emailRateLimits: subscriptionClaim.emailRateLimits ?? [],
    emailQuota: subscriptionClaim.emailQuota,
    apiRateLimits: subscriptionClaim.apiRateLimits ?? [],
    apiQuota: subscriptionClaim.apiQuota,
  };

  return data;
};
