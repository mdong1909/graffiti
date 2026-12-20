import { db } from '@graffiti/db';
import { envelopes, organisationMembers } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobs } from '@graffiti/lib/jobs/client';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { and, eq, inArray } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZLeaveOrganisationRequestSchema, ZLeaveOrganisationResponseSchema } from './leave-organisation.types';

export const leaveOrganisationRoute = authenticatedProcedure
  .input(ZLeaveOrganisationRequestSchema)
  .output(ZLeaveOrganisationResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { organisationId } = input;
    const userId = ctx.user.id;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: (organisation) => buildOrganisationAccessCondition(organisation, { organisationId, userId }),
      with: {
        teams: {
          columns: {
            id: true,
          },
        },
      },
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }

    // The organisation owner cannot leave their own organisation. Ownership must
    // be transferred to another member first.
    if (organisation.ownerUserId === userId) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You cannot leave an organisation you own. Please transfer ownership first.',
      });
    }

    const teamIds = organisation.teams.map((team) => team.id);

    await db.transaction(async (tx) => {
      // Leaving the org cascades the user out of every team via
      // OrganisationGroupMember, but their authored Envelope rows still
      // reference them. Reassign those to the org owner so they remain
      // reachable after the member loses access (mirrors delete-user.ts).
      if (teamIds.length > 0) {
        await tx
          .update(envelopes)
          .set({
            userId: organisation.ownerUserId,
          })
          .where(and(eq(envelopes.userId, userId), inArray(envelopes.teamId, teamIds)));
      }

      await tx
        .delete(organisationMembers)
        .where(and(eq(organisationMembers.userId, userId), eq(organisationMembers.organisationId, organisationId)));
    });

    await jobs.triggerJob({
      name: 'send.organisation-member-left.email',
      payload: {
        organisationId: organisation.id,
        memberUserId: userId,
      },
    });
  });
