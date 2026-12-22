import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  ZAdminTeamDataSchema,
  ZAdminTeamRoleSelectionSchema,
} from "@graffiti/shared/types/admin/team.ts";
import { z } from "zod";

import { adminDeleteTeamMember } from "../../../admin/admin-delete-team-member";
import { adminUpdateTeam } from "../../../admin/admin-update-team";
import { adminUpdateTeamMemberRole } from "../../../admin/admin-update-team-member-role";
import { resetTeamMonthlyStat } from "../../../admin/reset-team-monthly-stat";
import type { FateContext } from "../../context";
import { readRecord, viewerMutation } from "../../define";
import type { FateSelection } from "../../define";
import { adminTeamDataView, loadAdminTeamRecord } from "./types";

export const ZUpdateAdminTeamInputSchema = z.object({
  teamId: z.number().min(1),
  data: ZAdminTeamDataSchema,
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

export const adminTeamMutations = {
  "adminTeam.update": viewerMutation({
    type: "AdminTeam",
    input: ZUpdateAdminTeamInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, data } = input;

      await adminUpdateTeam({
        teamId,
        data,
      });

      return await readAdminTeam(ctx, teamId, selection);
    },
  }),

  "adminTeam.resetMonthlyStat": viewerMutation({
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

  "adminTeamMember.promoteToOwner": viewerMutation({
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

  "adminTeamMember.updateRole": viewerMutation({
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

  "adminTeamMember.delete": viewerMutation({
    type: "AdminTeam",
    input: ZDeleteAdminTeamMemberInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, memberId } = input;

      await adminDeleteTeamMember({
        teamId,
        memberId,
        requestMetadata: ctx.metadata,
      });

      return await readAdminTeam(ctx, teamId, selection);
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
