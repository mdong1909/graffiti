import { and, eq, exists } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import {
  envelopes,
  organisationGroupMembers,
  organisationGroups,
  organisationMembers,
  teams,
} from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';

import { adminProcedure } from '../trpc';
import { ZDeleteAdminTeamMemberRequestSchema, ZDeleteAdminTeamMemberResponseSchema } from './delete-team-member.types';

export const deleteAdminTeamMemberRoute = adminProcedure
  .input(ZDeleteAdminTeamMemberRequestSchema)
  .output(ZDeleteAdminTeamMemberResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { teamId, memberId } = input;

    ctx.logger.info({
      input: {
        teamId,
        memberId,
      },
    });

    const team = await db.query.teams.findFirst({
      where: eq(teams.id, teamId),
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
        },
      },
    });

    if (!team) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Team not found',
      });
    }

    const teamGroupToRemoveMemberFrom = team.teamGroups[0];

    if (!teamGroupToRemoveMemberFrom) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Member is not directly assigned to this team. Inherited members cannot be removed here.',
      });
    }

    const member = await db.query.organisationMembers.findFirst({
      where: eq(organisationMembers.id, memberId),
      columns: {
        userId: true,
      },
    });

    if (!member) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Member not found',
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
        .where(and(eq(envelopes.userId, member.userId), eq(envelopes.teamId, teamId)));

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
