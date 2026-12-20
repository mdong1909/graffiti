import { db } from '@graffiti/db';
import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { eq } from 'drizzle-orm';

import { maybeAuthenticatedProcedure } from '../trpc';
import {
  ZDeclineOrganisationMemberInviteRequestSchema,
  ZDeclineOrganisationMemberInviteResponseSchema,
} from './decline-organisation-member-invite.types';

export const declineOrganisationMemberInviteRoute = maybeAuthenticatedProcedure
  .input(ZDeclineOrganisationMemberInviteRequestSchema)
  .output(ZDeclineOrganisationMemberInviteResponseSchema)
  .mutation(async ({ input }) => {
    const { token } = input;

    const organisationMemberInvite = await db.query.organisationMemberInvites.findFirst({
      where: eq(organisationMemberInvites.token, token),
    });

    if (!organisationMemberInvite) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }

    await db
      .update(organisationMemberInvites)
      .set({
        status: OrganisationMemberInviteStatus.DECLINED,
      })
      .where(eq(organisationMemberInvites.id, organisationMemberInvite.id));

    // TODO: notify the team owner
  });
