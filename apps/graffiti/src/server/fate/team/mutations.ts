import { TeamMemberRole } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { orphanEnvelopes } from '@graffiti/lib/server-only/envelope/orphan-envelopes';
import { transferTeamEnvelopes } from '@graffiti/lib/server-only/envelope/transfer-team-envelopes';
import { createTeam } from '@graffiti/lib/server-only/team/create-team';
import { createTeamGroups } from '@graffiti/lib/server-only/team/create-team-groups';
import { createTeamMembers } from '@graffiti/lib/server-only/team/create-team-members';
import { deleteTeam } from '@graffiti/lib/server-only/team/delete-team';
import { deleteTeamGroup } from '@graffiti/lib/server-only/team/delete-team-group';
import { deleteTeamMember } from '@graffiti/lib/server-only/team/delete-team-member';
import { getTeamById, getTeamByUrl } from '@graffiti/lib/server-only/team/get-team';
import { updateTeam } from '@graffiti/lib/server-only/team/update-team';
import { updateTeamGroup } from '@graffiti/lib/server-only/team/update-team-group';
import { updateTeamMember } from '@graffiti/lib/server-only/team/update-team-member';
import { updateTeamPublicProfile } from '@graffiti/lib/server-only/team/update-team-public-profile';
import { updateTeamSettings } from '@graffiti/lib/server-only/team/update-team-settings';
import { ZCreateTeamGroupsRequestSchema } from '@graffiti/lib/types/team/create-team-groups.types';
import { ZCreateTeamMembersRequestSchema } from '@graffiti/lib/types/team/create-team-members.types';
import { ZCreateTeamRequestSchema } from '@graffiti/lib/types/team/create-team.types';
import { ZDeleteTeamGroupRequestSchema } from '@graffiti/lib/types/team/delete-team-group.types';
import { ZDeleteTeamMemberRequestSchema } from '@graffiti/lib/types/team/delete-team-member.types';
import { ZDeleteTeamRequestSchema } from '@graffiti/lib/types/team/delete-team.types';
import { ZUpdateTeamGroupRequestSchema } from '@graffiti/lib/types/team/update-team-group.types';
import { ZUpdateTeamMemberRequestSchema } from '@graffiti/lib/types/team/update-team-member.types';
import { ZUpdateTeamSettingsRequestSchema } from '@graffiti/lib/types/team/update-team-settings.types';
import { ZUpdateTeamRequestSchema } from '@graffiti/lib/types/team/update-team.types';
import { dataView } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';

import type { FateContext } from '../context';
import { readRecord, viewerMutation } from '../define';
import type { FateSelection } from '../define';
import { teamDataView, toTeamRecord } from './types';
import type { Team, TeamRecord } from './types';

/**
 * A team a write touched, by id alone. The writes below answered nothing under tRPC, and the viewer may no longer
 * see the team afterwards (it was deleted, or they left it), so the page refetches what it shows.
 */
const teamIdDataView = dataView<{ id: number }>('Team')({
  id: true,
});

const teamGroupIdDataView = dataView<{ id: string }>('TeamGroup')({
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
export const updatedTeamSettingsDataView = dataView<UpdatedTeamSettingsRecord>('UpdatedTeamSettings')({
  id: true,
  cssWarnings: true,
  team: teamDataView,
});

export type UpdatedTeamSettings = Entity<typeof updatedTeamSettingsDataView, 'UpdatedTeamSettings', { team: Team }>;

export const teamMutations = {
  'team.create': viewerMutation({
    type: 'Team',
    input: ZCreateTeamRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamName, teamUrl, organisationId, inheritMembers } = input;

      await createTeam({
        userId: viewer.id,
        teamName,
        teamUrl,
        organisationId,
        inheritMembers,
        requestMetadata: ctx.metadata,
      });

      const team = await getTeamByUrl({
        userId: viewer.id,
        teamUrl,
      });

      return await readTeamId(ctx, team.id, selection);
    },
  }),

  'team.update': viewerMutation({
    type: 'Team',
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
          requestMetadata: ctx.metadata,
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

  'team.delete': viewerMutation({
    type: 'Team',
    input: ZDeleteTeamRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, transferTeamId } = input;

      const team = await getTeamById({
        userId: viewer.id,
        teamId,
      });

      if (team.currentTeamRole !== TeamMemberRole.ADMIN) {
        throw new AppError(AppErrorCode.UNAUTHORIZED, {
          message: 'You are not allowed to delete this team',
        });
      }

      const transferTeam = transferTeamId
        ? await getTeamById({
            userId: viewer.id,
            teamId: transferTeamId,
          }).catch(() => {
            throw new AppError(AppErrorCode.INVALID_REQUEST, {
              message: 'Invalid transfer team ID',
            });
          })
        : undefined;

      // Being a member of the target team is not enough: a user can belong to teams in several
      // organisations, and documents must not leave the organisation that owns them.
      //
      // The target cannot be the team being deleted either. Moving a team's documents to itself moves
      // nothing, and because a target was given orphanEnvelopes never runs, so the pending and
      // completed documents it would have kept are deleted together with the team.
      if (transferTeam) {
        if (transferTeam.id === team.id || transferTeam.organisationId !== team.organisationId) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: 'Invalid transfer team ID',
          });
        }
      }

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

  'team.updateSettings': viewerMutation({
    type: 'UpdatedTeamSettings',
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

  'teamMember.createMany': viewerMutation({
    type: 'Team',
    input: ZCreateTeamMembersRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, organisationMembers } = input;

      await createTeamMembers({
        userId: viewer.id,
        teamId,
        membersToCreate: organisationMembers,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  'teamMember.update': viewerMutation({
    type: 'Team',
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

  'teamMember.delete': viewerMutation({
    type: 'Team',
    input: ZDeleteTeamMemberRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, memberId } = input;

      await deleteTeamMember({
        userId: viewer.id,
        teamId,
        memberId,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  'teamGroup.createMany': viewerMutation({
    type: 'Team',
    input: ZCreateTeamGroupsRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, groups } = input;

      await createTeamGroups({
        userId: viewer.id,
        teamId,
        groups,
      });

      return await readTeamId(ctx, teamId, selection);
    },
  }),

  'teamGroup.update': viewerMutation({
    type: 'TeamGroup',
    input: ZUpdateTeamGroupRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { id, data } = input;

      await updateTeamGroup({
        userId: viewer.id,
        id,
        data,
      });

      return await readRecord(ctx, teamGroupIdDataView, { id }, selection);
    },
  }),

  'teamGroup.delete': viewerMutation({
    type: 'TeamGroup',
    input: ZDeleteTeamGroupRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, teamGroupId } = input;

      await deleteTeamGroup({
        userId: viewer.id,
        teamId,
        teamGroupId,
      });

      return await readRecord(ctx, teamGroupIdDataView, { id: teamGroupId }, selection);
    },
  }),
};

export const readTeamId = async (ctx: FateContext, teamId: number, selection: FateSelection) =>
  await readRecord(ctx, teamIdDataView, { id: teamId }, selection);
