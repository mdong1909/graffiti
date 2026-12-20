import { and, desc, eq, exists } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import {
  organisationGroupMembers,
  organisationMemberInvites,
  organisationMembers,
  teamGroups,
  teams,
} from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getHighestOrganisationRoleInGroup } from '@graffiti/lib/utils/organisations';
import { getHighestTeamRoleInGroup } from '@graffiti/lib/utils/teams';

import { adminProcedure } from '../trpc';
import { ZGetAdminTeamRequestSchema, ZGetAdminTeamResponseSchema } from './get-admin-team.types';

export const getAdminTeamRoute = adminProcedure
  .input(ZGetAdminTeamRequestSchema)
  .output(ZGetAdminTeamResponseSchema)
  .query(async ({ input, ctx }) => {
    const { teamId } = input;

    ctx.logger.info({
      input: {
        teamId,
      },
    });

    const team = await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
      with: {
        organisation: {
          columns: {
            id: true,
            name: true,
            url: true,
            ownerUserId: true,
          },
          with: {
            organisationGlobalSettings: true,
          },
        },
        teamEmail: true,
        teamGlobalSettings: true,
      },
    });

    if (!team) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Team not found',
      });
    }

    const [teamMembers, pendingInvites] = await Promise.all([
      db.query.organisationMembers.findMany({
        where: (member) =>
          and(
            eq(member.organisationId, team.organisationId),
            exists(
              db
                .select({ id: organisationGroupMembers.id })
                .from(organisationGroupMembers)
                .innerJoin(teamGroups, eq(teamGroups.organisationGroupId, organisationGroupMembers.groupId))
                .where(
                  and(eq(organisationGroupMembers.organisationMemberId, member.id), eq(teamGroups.teamId, teamId)),
                ),
            ),
          ),
        orderBy: desc(organisationMembers.createdAt),
        columns: {
          id: true,
          userId: true,
          createdAt: true,
        },
        with: {
          organisationGroupMembers: {
            with: {
              group: {
                with: {
                  teamGroups: {
                    where: eq(teamGroups.teamId, teamId),
                  },
                },
              },
            },
          },
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      }),
      // Invites are organisation-scoped in the schema (no team relation), so this is intentionally
      // all pending invites for the team's parent organisation.
      db.query.organisationMemberInvites.findMany({
        where: and(
          eq(organisationMemberInvites.organisationId, team.organisationId),
          eq(organisationMemberInvites.status, OrganisationMemberInviteStatus.PENDING),
        ),
        orderBy: desc(organisationMemberInvites.createdAt),
        columns: {
          id: true,
          email: true,
          createdAt: true,
          organisationRole: true,
          status: true,
        },
      }),
    ]);

    const mappedTeamMembers = teamMembers.map((teamMember) => {
      const groups = teamMember.organisationGroupMembers.map(({ group }) => group);

      return {
        id: teamMember.id,
        userId: teamMember.userId,
        createdAt: teamMember.createdAt,
        user: teamMember.user,
        teamRole: getHighestTeamRoleInGroup(groups.flatMap((group) => group.teamGroups)),
        organisationRole: getHighestOrganisationRoleInGroup(groups),
      };
    });

    return {
      ...team,
      memberCount: mappedTeamMembers.length,
      teamMembers: mappedTeamMembers,
      pendingInvites,
    };
  });
