import { TeamType } from "@graffiti/db/enums";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { adminDeleteTeam } from "@graffiti/lib/server-only/admin/admin-delete-team";
import { adminDeleteTeamMember } from "@graffiti/lib/server-only/admin/admin-delete-team-member";
import { adminUpdateTeam } from "@graffiti/lib/server-only/admin/admin-update-team";
import { adminUpdateTeamMemberRole } from "@graffiti/lib/server-only/admin/admin-update-team-member-role";
import { createSubscriptionClaim } from "@graffiti/lib/server-only/admin/create-subscription-claim";
import { deleteSubscriptionClaim } from "@graffiti/lib/server-only/admin/delete-subscription-claim";
import { resetTeamMonthlyStat } from "@graffiti/lib/server-only/admin/reset-team-monthly-stat";
import { updateSubscriptionClaim } from "@graffiti/lib/server-only/admin/update-subscription-claim";
import { getSubscriptionClaim } from "@graffiti/lib/server-only/subscription/get-subscription-claim";
import { createTeam } from "@graffiti/lib/server-only/team/create-team";
import { ZSubscriptionClaimDataSchema } from "@graffiti/lib/types/admin/subscription-claim";
import {
  ZAdminTeamDataSchema,
  ZAdminTeamRoleSelectionSchema,
} from "@graffiti/lib/types/admin/team";
import { ZNameSchema } from "@graffiti/lib/types/name";
import { INTERNAL_CLAIM_ID } from "@graffiti/lib/types/subscription";
import { ZTeamUrlSchema } from "@graffiti/lib/types/team-url";
import { prefixedId } from "@graffiti/lib/universal/id";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import type { FateContext } from "../../context";
import { readRecord } from "../../define";
import type { FateSelection } from "../../define";
import { adminMutation } from "../guard";
import { adminResultDataView } from "../result";
import {
  adminTeamDataView,
  loadAdminTeamRecord,
  subscriptionClaimDataView,
  toSubscriptionClaimRecord,
} from "./types";
import type { AdminTeam, AdminTeamRecord } from "./types";

export type AdminTeamUpdateRecord = {
  id: number;
  /**
   * Whether the owner was emailed about changed limits.
   */
  isNotificationSent: boolean;
  team: AdminTeamRecord;
};

/**
 * What updating a team answers: the team as it now is, and whether its owner was notified.
 */
export const adminTeamUpdateDataView = dataView<AdminTeamUpdateRecord>("AdminTeamUpdate")({
  id: true,
  isNotificationSent: true,
  team: adminTeamDataView,
});

export type AdminTeamUpdate = Entity<
  typeof adminTeamUpdateDataView,
  "AdminTeamUpdate",
  { team: AdminTeam }
>;

export const ZCreateAdminTeamInputSchema = z.object({
  ownerUserId: z.number(),
  data: z.object({
    name: ZNameSchema,
    url: ZTeamUrlSchema.optional(),
  }),
});

export const ZUpdateAdminTeamInputSchema = z.object({
  teamId: z.number().min(1),
  data: ZAdminTeamDataSchema,
  notifyTeam: z.boolean().optional(),
});

export const ZDeleteAdminTeamInputSchema = z.object({
  teamId: z.number().min(1),
  teamName: z.string().min(1),
  sendEmailToOwner: z.boolean(),
});

export const ZResetTeamMonthlyStatInputSchema = z.object({
  teamId: z.number().min(1),
  counter: z.enum(["document", "email", "api"]),
});

export const ZPromoteMemberToOwnerInputSchema = z.object({
  teamId: z.number().min(1),
  userId: z.number().min(1),
});

export const ZUpdateAdminTeamMemberRoleInputSchema = z.object({
  teamId: z.number().min(1),
  userId: z.number().min(1),
  role: ZAdminTeamRoleSelectionSchema,
});

export const ZDeleteAdminTeamMemberInputSchema = z.object({
  teamId: z.number().min(1),
  memberId: z.string().min(1),
});

export const ZUpdateSubscriptionClaimInputSchema = z.object({
  id: z.string(),
  data: ZSubscriptionClaimDataSchema,
});

export const ZDeleteSubscriptionClaimInputSchema = z.object({
  id: z.string(),
});

export const adminTeamMutations = {
  "adminTeam.create": adminMutation({
    type: "AdminResult",
    input: ZCreateAdminTeamInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { ownerUserId, data } = input;

      const freeSubscriptionClaim = await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE);

      const team = await createTeam({
        userId: ownerUserId,
        teamName: data.name,
        teamUrl: data.url ?? prefixedId("team"),
        type: TeamType.TEAM,
        claim: freeSubscriptionClaim,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: String(team.id),
        },
        selection,
      );
    },
  }),

  "adminTeam.update": adminMutation({
    type: "AdminTeamUpdate",
    input: ZUpdateAdminTeamInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, data, notifyTeam } = input;

      const { isNotificationSent } = await adminUpdateTeam({
        teamId,
        data,
        notifyTeam,
      });

      return await readRecord(
        ctx,
        adminTeamUpdateDataView,
        {
          id: teamId,
          isNotificationSent,
          team: await requireAdminTeamRecord(teamId),
        },
        selection,
      );
    },
  }),

  "adminTeam.delete": adminMutation({
    type: "AdminResult",
    input: ZDeleteAdminTeamInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, teamName, sendEmailToOwner } = input;

      await adminDeleteTeam({
        teamId,
        teamName,
        sendEmailToOwner,
        requestedByUserId: viewer.id,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: String(teamId),
        },
        selection,
      );
    },
  }),

  "adminTeam.resetMonthlyStat": adminMutation({
    type: "AdminTeam",
    input: ZResetTeamMonthlyStatInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, counter } = input;

      await resetTeamMonthlyStat({
        teamId,
        counter,
      });

      return await readAdminTeam(ctx, teamId, selection);
    },
  }),

  "adminTeamMember.promoteToOwner": adminMutation({
    type: "AdminTeam",
    input: ZPromoteMemberToOwnerInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, userId } = input;

      await adminUpdateTeamMemberRole({
        teamId,
        userId,
        role: "OWNER",
      });

      return await readAdminTeam(ctx, teamId, selection);
    },
  }),

  "adminTeamMember.updateRole": adminMutation({
    type: "AdminTeam",
    input: ZUpdateAdminTeamMemberRoleInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, userId, role } = input;

      await adminUpdateTeamMemberRole({
        teamId,
        userId,
        role,
      });

      return await readAdminTeam(ctx, teamId, selection);
    },
  }),

  "adminTeamMember.delete": adminMutation({
    type: "AdminTeam",
    input: ZDeleteAdminTeamMemberInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, memberId } = input;

      await adminDeleteTeamMember({
        teamId,
        memberId,
      });

      return await readAdminTeam(ctx, teamId, selection);
    },
  }),

  "subscriptionClaim.create": adminMutation({
    type: "SubscriptionClaim",
    input: ZSubscriptionClaimDataSchema,
    resolve: async ({ ctx, input, selection }) => {
      const claim = await createSubscriptionClaim(input);

      return await readRecord(
        ctx,
        subscriptionClaimDataView,
        toSubscriptionClaimRecord(claim),
        selection,
      );
    },
  }),

  "subscriptionClaim.update": adminMutation({
    type: "SubscriptionClaim",
    input: ZUpdateSubscriptionClaimInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, data } = input;

      const claim = await updateSubscriptionClaim({
        id,
        data,
      });

      return await readRecord(
        ctx,
        subscriptionClaimDataView,
        toSubscriptionClaimRecord(claim),
        selection,
      );
    },
  }),

  "subscriptionClaim.delete": adminMutation({
    type: "AdminResult",
    input: ZDeleteSubscriptionClaimInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await deleteSubscriptionClaim({
        id,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id,
        },
        selection,
      );
    },
  }),
};

const requireAdminTeamRecord = async (teamId: number) => {
  const team = await loadAdminTeamRecord(teamId);

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  return team;
};

const readAdminTeam = async (ctx: FateContext, teamId: number, selection: FateSelection) =>
  await readRecord(ctx, adminTeamDataView, await requireAdminTeamRecord(teamId), selection);
