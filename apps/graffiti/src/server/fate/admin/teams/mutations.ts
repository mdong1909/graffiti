import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { prefixedId } from "@graffiti/shared/id.ts";
import { TeamType } from "@graffiti/shared/records/enums.ts";
import {
  ZAdminTeamDataSchema,
  ZAdminTeamRoleSelectionSchema,
} from "@graffiti/shared/types/admin/team.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ZTeamUrlSchema } from "@graffiti/shared/types/team-url.ts";
import { z } from "zod";

import { adminDeleteTeam } from "../../../admin/admin-delete-team";
import { adminDeleteTeamMember } from "../../../admin/admin-delete-team-member";
import { adminUpdateTeam } from "../../../admin/admin-update-team";
import { adminUpdateTeamMemberRole } from "../../../admin/admin-update-team-member-role";
import { resetTeamMonthlyStat } from "../../../admin/reset-team-monthly-stat";
import { createTeam } from "../../../team/create-team";
import type { FateContext } from "../../context";
import { readRecord } from "../../define";
import type { FateSelection } from "../../define";
import { adminMutation } from "../guard";
import { adminResultDataView } from "../result";
import { adminTeamDataView, loadAdminTeamRecord } from "./types";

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

export const adminTeamMutations = {
  "adminTeam.create": adminMutation({
    type: "AdminResult",
    input: ZCreateAdminTeamInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { ownerUserId, data } = input;

      const team = await createTeam({
        userId: ownerUserId,
        teamName: data.name,
        teamUrl: data.url ?? prefixedId("team"),
        type: TeamType.TEAM,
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
