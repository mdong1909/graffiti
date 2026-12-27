import { ZCreateTeamMemberInvitesRequestSchema } from "@graffiti/shared/types/team/create-team-member-invites.types.ts";
import { ZUpdateTeamMemberRequestSchema } from "@graffiti/shared/types/team/update-team-member.types.ts";
import { ZUpdateTeamSettingsRequestSchema } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { ZUpdateTeamRequestSchema } from "@graffiti/shared/types/team/update-team.types.ts";
import { dataView } from "@nkzw/fate/server";
import { z } from "zod";

import { createTeamMemberInvites } from "../../team/create-team-member-invites";
import { deleteTeamMemberInvites } from "../../team/delete-team-member-invites";
import { deleteTeamMembers } from "../../team/delete-team-members";
import { getTeamById } from "../../team/get-team";
import { resendTeamMemberInvite } from "../../team/resend-team-member-invite";
import { updateTeam } from "../../team/update-team";
import { updateTeamMember } from "../../team/update-team-member";
import { updateTeamSettings } from "../../team/update-team-settings";
import type { FateContext } from "../context";
import { readRecord, viewerMutation } from "../define";
import type { FateSelection } from "../define";
import { teamDataView, toTeamRecord } from "./types";

/**
 * A team a write touched, by id alone. The writes below answered nothing under tRPC, so the page refetches what it
 * shows.
 */
const teamIdDataView = dataView<{ id: number }>("Team")({
  id: true,
});

const uniqueIds = (message: string) =>
  z
    .array(z.string())
    .min(1)
    .refine((items) => new Set(items).size === items.length, {
      message,
    });

export const ZDeleteTeamMembersInputSchema = z.object({
  estateId: z.number(),
  memberIds: uniqueIds("Member ids must be unique, no duplicate values allowed"),
});

export const ZDeleteTeamInvitesInputSchema = z.object({
  estateId: z.number(),
  invitationIds: uniqueIds("Invitation ids must be unique, no duplicate values allowed"),
});

export const ZResendTeamInviteInputSchema = z.object({
  estateId: z.number(),
  invitationId: z.string(),
});

/**
 * Member and invite writes answer with the team's id alone, and the page refetches its tables itself.
 */
export const teamMutations = {
  "team.update": viewerMutation({
    type: "Team",
    input: ZUpdateTeamRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, data } = input;
      const { name } = data;

      if (name) {
        await updateTeam({
          userId: viewer.id,
          estateId,
          name,
        });
      }

      return await readTeamId(ctx, estateId, selection);
    },
  }),

  "team.updateSettings": viewerMutation({
    type: "Team",
    input: ZUpdateTeamSettingsRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, data } = input;

      await updateTeamSettings({
        userId: viewer.id,
        estateId,
        data,
      });

      const team = await getTeamById({
        userId: viewer.id,
        estateId,
      });

      return await readRecord(ctx, teamDataView, toTeamRecord(team), selection);
    },
  }),

  "team.inviteMembers": viewerMutation({
    type: "Team",
    input: ZCreateTeamMemberInvitesRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, invitations } = input;

      await createTeamMemberInvites({
        userId: viewer.id,
        userName: viewer.name || "",
        estateId,
        invitations,
      });

      return await readTeamId(ctx, estateId, selection);
    },
  }),

  "team.updateMember": viewerMutation({
    type: "Team",
    input: ZUpdateTeamMemberRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, memberId, data } = input;

      await updateTeamMember({
        userId: viewer.id,
        estateId,
        memberId,
        data,
      });

      return await readTeamId(ctx, estateId, selection);
    },
  }),

  "team.deleteMembers": viewerMutation({
    type: "Team",
    input: ZDeleteTeamMembersInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, memberIds } = input;

      await deleteTeamMembers({
        userId: viewer.id,
        estateId,
        memberIds,
        requestMetadata: ctx.metadata,
      });

      return await readTeamId(ctx, estateId, selection);
    },
  }),

  "team.deleteInvites": viewerMutation({
    type: "Team",
    input: ZDeleteTeamInvitesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, invitationIds } = input;

      await deleteTeamMemberInvites({
        userId: viewer.id,
        estateId,
        invitationIds,
      });

      return await readTeamId(ctx, estateId, selection);
    },
  }),

  "team.resendInvite": viewerMutation({
    type: "Team",
    input: ZResendTeamInviteInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { estateId, invitationId } = input;

      await resendTeamMemberInvite({
        userId: viewer.id,
        userName: viewer.name || "",
        estateId,
        invitationId,
      });

      return await readTeamId(ctx, estateId, selection);
    },
  }),
};

export const readTeamId = async (ctx: FateContext, estateId: number, selection: FateSelection) =>
  await readRecord(ctx, teamIdDataView, { id: estateId }, selection);
