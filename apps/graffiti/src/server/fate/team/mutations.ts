import { TeamMemberRole } from "@graffiti/db/enums";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { orphanEnvelopes } from "@graffiti/lib/server-only/envelope/orphan-envelopes";
import { transferTeamEnvelopes } from "@graffiti/lib/server-only/envelope/transfer-team-envelopes";
import { createTeam } from "@graffiti/lib/server-only/team/create-team";
import { createTeamMemberInvites } from "@graffiti/lib/server-only/team/create-team-member-invites";
import { assertTeamCanBeDeleted, deleteTeam } from "@graffiti/lib/server-only/team/delete-team";
import { deleteTeamMemberInvites } from "@graffiti/lib/server-only/team/delete-team-member-invites";
import { deleteTeamMembers } from "@graffiti/lib/server-only/team/delete-team-members";
import { getTeamById, getTeamByUrl } from "@graffiti/lib/server-only/team/get-team";
import { leaveTeam } from "@graffiti/lib/server-only/team/leave-team";
import { resendTeamMemberInvite } from "@graffiti/lib/server-only/team/resend-team-member-invite";
import { updateTeam } from "@graffiti/lib/server-only/team/update-team";
import { updateTeamAuthenticationPortal } from "@graffiti/lib/server-only/team/update-team-authentication-portal";
import { updateTeamMember } from "@graffiti/lib/server-only/team/update-team-member";
import { updateTeamPublicProfile } from "@graffiti/lib/server-only/team/update-team-public-profile";
import { updateTeamSettings } from "@graffiti/lib/server-only/team/update-team-settings";
import { ZCreateTeamMemberInvitesRequestSchema } from "@graffiti/lib/types/team/create-team-member-invites.types";
import { ZCreateTeamRequestSchema } from "@graffiti/lib/types/team/create-team.types";
import { ZDeleteTeamRequestSchema } from "@graffiti/lib/types/team/delete-team.types";
import { ZUpdateTeamAuthenticationPortalRequestSchema } from "@graffiti/lib/types/team/update-team-authentication-portal.types";
import { ZUpdateTeamMemberRequestSchema } from "@graffiti/lib/types/team/update-team-member.types";
import { ZUpdateTeamSettingsRequestSchema } from "@graffiti/lib/types/team/update-team-settings.types";
import { ZUpdateTeamRequestSchema } from "@graffiti/lib/types/team/update-team.types";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import type { FateContext } from "../context";
import { readRecord, viewerMutation } from "../define";
import type { FateSelection } from "../define";
import { teamDataView, toTeamRecord } from "./types";
import type { Team, TeamRecord } from "./types";

/**
 * A team a write touched, by id alone. The writes below answered nothing under tRPC, and the viewer may no longer
 * see the team afterwards (it was deleted, or they left it), so the page refetches what it shows.
 */
const teamIdDataView = dataView<{ id: number }>("Team")({
  id: true,
});

export type UpdatedTeamSettingsRecord = {
  id: number;
  /**
   * JSON text of what the branding CSS sanitiser removed, or null when it removed nothing.
   */
  cssWarnings: string | null;
  team: TeamRecord;
};

/**
 * What saving a team's settings answers: the team with its new settings, and the sanitiser's warnings once.
 */
export const updatedTeamSettingsDataView = dataView<UpdatedTeamSettingsRecord>(
  "UpdatedTeamSettings",
)({
  id: true,
  cssWarnings: true,
  team: teamDataView,
});

export type UpdatedTeamSettings = Entity<
  typeof updatedTeamSettingsDataView,
  "UpdatedTeamSettings",
  { team: Team }
>;

const uniqueIds = (message: string) =>
  z
    .array(z.string())
    .min(1)
    .refine((items) => new Set(items).size === items.length, {
      message,
    });

export const ZTeamIdInputSchema = z.object({
  teamId: z.number(),
});

export const ZDeleteTeamMembersInputSchema = z.object({
  teamId: z.number(),
  memberIds: uniqueIds("Member ids must be unique, no duplicate values allowed"),
});

export const ZDeleteTeamInvitesInputSchema = z.object({
  teamId: z.number(),
  invitationIds: uniqueIds("Invitation ids must be unique, no duplicate values allowed"),
});

export const ZResendTeamInviteInputSchema = z.object({
  teamId: z.number(),
  invitationId: z.string(),
});

/**
 * Member and invite writes answer with the team's id alone: the write can take the viewer out of the team (leaving
 * it), and the page refetches its tables itself.
 */
export const teamMutations = {
  "team.create": viewerMutation({
    type: "Team",
    input: ZCreateTeamRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamName, teamUrl } = input;

      await createTeam({
        userId: viewer.id,
        teamName,
        teamUrl,
      });

      const team = await getTeamByUrl({
        userId: viewer.id,
        teamUrl,
      });

      return await readTeamId(ctx, team.id, selection);
    },
  }),

  "team.update": viewerMutation({
    type: "Team",
    input: ZUpdateTeamRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, data } = input;
      const { name, url, profileBio, profileEnabled } = data;

      if (name || url) {
        await updateTeam({
          userId: viewer.id,
          teamId,
          data: {
            name,
            url,
          },
        });
      }

      if (profileBio || profileEnabled !== undefined) {
        await updateTeamPublicProfile({
          userId: viewer.id,
          teamId,
          data: {
            bio: profileBio,
            enabled: profileEnabled,
          },
        });
      }

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.delete": viewerMutation({
    type: "Team",
    input: ZDeleteTeamRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, transferTeamId } = input;

      const team = await getTeamById({
        userId: viewer.id,
        teamId,
      });

      if (team.currentTeamRole !== TeamMemberRole.ADMIN) {
        throw new AppError(AppErrorCode.UNAUTHORIZED, {
          message: "You are not allowed to delete this team",
        });
      }

      const transferTeam = transferTeamId
        ? await getTeamById({
            userId: viewer.id,
            teamId: transferTeamId,
          }).catch(() => {
            throw new AppError(AppErrorCode.INVALID_REQUEST, {
              message: "Invalid transfer team ID",
            });
          })
        : undefined;

      // Being a member of the target team is not enough: an admin of someone else's team could otherwise move
      // its documents into a team of their own, so documents only move between teams with the same owner.
      //
      // The target cannot be the team being deleted either. Moving a team's documents to itself moves nothing,
      // and because a target was given orphanEnvelopes never runs, so the pending and completed documents it
      // would have kept are deleted together with the team.
      if (transferTeam) {
        if (transferTeam.id === team.id || transferTeam.ownerUserId !== team.ownerUserId) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: "Invalid transfer team ID",
          });
        }
      }

      // Checked before any document moves, so a refused deletion keeps the team's documents.
      await assertTeamCanBeDeleted({
        userId: viewer.id,
        teamId,
      });

      if (transferTeam) {
        await transferTeamEnvelopes({
          sourceTeamId: teamId,
          targetTeamId: transferTeam.id,
        });
      } else {
        await orphanEnvelopes({ teamId });
      }

      await deleteTeam({
        userId: viewer.id,
        teamId,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.updateSettings": viewerMutation({
    type: "UpdatedTeamSettings",
    input: ZUpdateTeamSettingsRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, data } = input;

      const { cssWarnings } = await updateTeamSettings({
        userId: viewer.id,
        teamId,
        data,
      });

      const team = await getTeamById({
        userId: viewer.id,
        teamId,
      });

      return await readRecord(
        ctx,
        updatedTeamSettingsDataView,
        {
          id: teamId,
          cssWarnings: cssWarnings && cssWarnings.length > 0 ? JSON.stringify(cssWarnings) : null,
          team: toTeamRecord(team),
        },
        selection,
      );
    },
  }),

  "team.leave": viewerMutation({
    type: "Team",
    input: ZTeamIdInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId } = input;

      await leaveTeam({
        userId: viewer.id,
        teamId,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.updateAuthenticationPortal": viewerMutation({
    type: "Team",
    input: ZUpdateTeamAuthenticationPortalRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, data } = input;

      await updateTeamAuthenticationPortal({
        userId: viewer.id,
        teamId,
        data,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.inviteMembers": viewerMutation({
    type: "Team",
    input: ZCreateTeamMemberInvitesRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, invitations } = input;

      await createTeamMemberInvites({
        userId: viewer.id,
        userName: viewer.name || "",
        teamId,
        invitations,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.updateMember": viewerMutation({
    type: "Team",
    input: ZUpdateTeamMemberRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, memberId, data } = input;

      await updateTeamMember({
        userId: viewer.id,
        teamId,
        memberId,
        data,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.deleteMembers": viewerMutation({
    type: "Team",
    input: ZDeleteTeamMembersInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, memberIds } = input;

      await deleteTeamMembers({
        userId: viewer.id,
        teamId,
        memberIds,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.deleteInvites": viewerMutation({
    type: "Team",
    input: ZDeleteTeamInvitesInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, invitationIds } = input;

      await deleteTeamMemberInvites({
        userId: viewer.id,
        teamId,
        invitationIds,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  "team.resendInvite": viewerMutation({
    type: "Team",
    input: ZResendTeamInviteInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, invitationId } = input;

      await resendTeamMemberInvite({
        userId: viewer.id,
        userName: viewer.name || "",
        teamId,
        invitationId,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),
};

export const readTeamId = async (ctx: FateContext, teamId: number, selection: FateSelection) =>
  await readRecord(ctx, teamIdDataView, { id: teamId }, selection);
