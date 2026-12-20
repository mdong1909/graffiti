import { and, eq, inArray } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { envelopes, organisationMembers, organisations } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobs } from '@graffiti/lib/jobs/client';

import { adminProcedure } from '../trpc';
import {
  ZDeleteAdminOrganisationMemberRequestSchema,
  ZDeleteAdminOrganisationMemberResponseSchema,
} from './delete-organisation-member.types';

export const deleteAdminOrganisationMemberRoute = adminProcedure
  .input(ZDeleteAdminOrganisationMemberRequestSchema)
  .output(ZDeleteAdminOrganisationMemberResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { organisationId, organisationMemberId } = input;

    ctx.logger.info({
      input: {
        organisationId,
        organisationMemberId,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: eq(organisations.id, organisationId),
      with: {
        teams: {
          columns: {
            id: true,
          },
        },
        members: {
          columns: {
            id: true,
            userId: true,
          },
        },
      },
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Organisation not found',
      });
    }

    const memberToDelete = organisation.members.find((member) => member.id === organisationMemberId);

    if (!memberToDelete) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Member not found in this organisation',
      });
    }

    if (memberToDelete.userId === organisation.ownerUserId) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Cannot remove the organisation owner. Transfer ownership first.',
      });
    }

    const teamIds = organisation.teams.map((team) => team.id);

    await db.transaction(async (tx) => {
      // Removing an OrganisationMember cascades the user out of every team in
      // the org via OrganisationGroupMember, but their authored Envelope rows
      // still reference them. Reassign those to the org owner so they remain
      // reachable after the member loses access (mirrors delete-user.ts).
      if (teamIds.length > 0) {
        await tx
          .update(envelopes)
          .set({
            userId: organisation.ownerUserId,
          })
          .where(and(eq(envelopes.userId, memberToDelete.userId), inArray(envelopes.teamId, teamIds)));
      }

      await tx
        .delete(organisationMembers)
        .where(
          and(eq(organisationMembers.id, organisationMemberId), eq(organisationMembers.organisationId, organisationId)),
        );
    });

    await jobs.triggerJob({
      name: 'send.organisation-member-left.email',
      payload: {
        organisationId,
        memberUserId: memberToDelete.userId,
      },
    });
  });
