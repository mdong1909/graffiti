import { db } from '@graffiti/db';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { getMemberOrganisationRole } from '@graffiti/lib/server-only/team/get-member-roles';
import { isOrganisationRoleWithinUserHierarchy } from '@graffiti/lib/utils/organisations';
import { and, eq, inArray } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZDeleteOrganisationMemberInvitesRequestSchema,
  ZDeleteOrganisationMemberInvitesResponseSchema,
} from './delete-organisation-member-invites.types';

export const deleteOrganisationMemberInvitesRoute = authenticatedProcedure
  //   .meta(deleteOrganisationMemberInvitesMeta)
  .input(ZDeleteOrganisationMemberInvitesRequestSchema)
  .output(ZDeleteOrganisationMemberInvitesResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { organisationId, invitationIds } = input;
    const userId = ctx.user.id;

    ctx.logger.info({
      input: {
        organisationId,
        invitationIds,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: (organisation) =>
        buildOrganisationAccessCondition(organisation, {
          organisationId,
          userId,
          roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
        }),
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }

    const currentOrganisationMemberRole = await getMemberOrganisationRole({
      organisationId: organisation.id,
      reference: {
        type: 'User',
        id: userId,
      },
    });

    const invitesToDelete = await db.query.organisationMemberInvites.findMany({
      where: and(
        inArray(organisationMemberInvites.id, invitationIds),
        eq(organisationMemberInvites.organisationId, organisation.id),
      ),
      columns: {
        id: true,
        organisationRole: true,
      },
    });

    const hasUnauthorizedRoleAccess = invitesToDelete.some(
      (invite) => !isOrganisationRoleWithinUserHierarchy(currentOrganisationMemberRole, invite.organisationRole),
    );

    if (hasUnauthorizedRoleAccess) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'User does not have permission to delete invitations for higher roles',
      });
    }

    await db
      .delete(organisationMemberInvites)
      .where(
        and(
          inArray(organisationMemberInvites.id, invitationIds),
          eq(organisationMemberInvites.organisationId, organisationId),
        ),
      );
  });
