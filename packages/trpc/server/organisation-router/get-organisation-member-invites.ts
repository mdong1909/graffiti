import { db } from '@graffiti/db';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZGetOrganisationMemberInvitesRequestSchema,
  ZGetOrganisationMemberInvitesResponseSchema,
} from './get-organisation-member-invites.types';

export const getOrganisationMemberInvitesRoute = authenticatedProcedure
  //   .meta(getOrganisationMemberInvitesMeta)
  .input(ZGetOrganisationMemberInvitesRequestSchema)
  .output(ZGetOrganisationMemberInvitesResponseSchema)
  .query(async ({ input, ctx }) => {
    const { user } = ctx;

    const { status } = input;

    return await db.query.organisationMemberInvites.findMany({
      where: and(
        eq(organisationMemberInvites.email, user.email),
        status === undefined ? undefined : eq(organisationMemberInvites.status, status),
      ),
      with: {
        organisation: {
          columns: {
            id: true,
            name: true,
            url: true,
            avatarImageId: true,
          },
        },
      },
    });
  });
