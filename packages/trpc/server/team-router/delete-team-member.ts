import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { envelopes, organisationGroupMembers, organisationGroups } from '@graffiti/db/schema';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getMemberRoles } from '@graffiti/lib/server-only/team/get-member-roles';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import { isTeamRoleWithinUserHierarchy } from '@graffiti/lib/utils/teams';
import { and, eq, exists } from 'drizzle-orm';

import { logger } from '@graffiti/lib/utils/logger';
import { authenticatedProcedure } from '../trpc';
import { ZDeleteTeamMemberRequestSchema, ZDeleteTeamMemberResponseSchema } from './delete-team-member.types';

export const deleteTeamMemberRoute = authenticatedProcedure
  .input(ZDeleteTeamMemberRequestSchema)
  .output(ZDeleteTeamMemberResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { teamId, memberId } = input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        teamId,
        memberId,
      },
    });

    const team = await db.query.teams.findFirst({
      where: (team) =>
        buildTeamAccessCondition(team, {
          teamId,
          userId: user.id,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
      with: {
        organisation: {
          columns: {
            ownerUserId: true,
          },
        },
        teamGroups: {
          where: (teamGroup) =>
            exists(
              db
                .select({ id: organisationGroups.id })
                .from(organisationGroups)
                .where(
                  and(
                    eq(organisationGroups.id, teamGroup.organisationGroupId),
                    eq(organisationGroups.type, OrganisationGroupType.INTERNAL_TEAM),
                    exists(
                      db
                        .select({ id: organisationGroupMembers.id })
                        .from(organisationGroupMembers)
                        .where(
                          and(
                            eq(organisationGroupMembers.groupId, organisationGroups.id),
                            eq(organisationGroupMembers.organisationMemberId, memberId),
                          ),
                        ),
                    ),
                  ),
                ),
            ),
          with: {
            organisationGroup: {
              with: {
                organisationGroupMembers: {
                  with: {
                    organisationMember: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!team) {
      throw new AppError(AppErrorCode.UNAUTHORIZED);
    }

    const { teamRole: currentUserTeamRole } = await getMemberRoles({
      teamId,
      reference: {
        type: 'User',
        id: user.id,
      },
    });

    const { teamRole: currentMemberToDeleteTeamRole } = await getMemberRoles({
      teamId,
      reference: {
        type: 'Member',
        id: memberId,
      },
    });

    // Check role permissions.
    if (!isTeamRoleWithinUserHierarchy(currentUserTeamRole, currentMemberToDeleteTeamRole)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'Cannot remove a member with a higher role',
      });
    }

    const teamGroupToRemoveMemberFrom = team.teamGroups[0];

    // Sanity check.
    // This means that the member was inherited (which means they should not be deleted directly)
    // or it means that they are not part of any team groups relating to this?
    if (team.teamGroups.length !== 1) {
      logger.error('Member must have 1 one internal team group. This should not happen.');

      // Todo: Logging.
    }

    if (team.teamGroups.length === 0) {
      throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
        message: 'Team has no internal team groups',
      });
    }

    const removedMember = teamGroupToRemoveMemberFrom.organisationGroup.organisationGroupMembers.find(
      (ogm) => ogm.organisationMember.id === memberId,
    );

    if (!removedMember) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Member not found in this team',
      });
    }

    await db.transaction(async (tx) => {
      // Removing a user from a single team drops their INTERNAL_TEAM
      // OrganisationGroupMember link, but Envelope rows they authored in this
      // team still point at their userId. Reassign to the org owner so those
      // envelopes remain reachable after the member loses team access.
      await tx
        .update(envelopes)
        .set({
          userId: team.organisation.ownerUserId,
        })
        .where(and(eq(envelopes.userId, removedMember.organisationMember.userId), eq(envelopes.teamId, teamId)));

      await tx
        .delete(organisationGroupMembers)
        .where(
          and(
            eq(organisationGroupMembers.organisationMemberId, memberId),
            eq(organisationGroupMembers.groupId, teamGroupToRemoveMemberFrom.organisationGroupId),
          ),
        );
    });
  });
