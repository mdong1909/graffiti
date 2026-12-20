import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { organisationGroups } from '@graffiti/db/schema';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { getMemberOrganisationRole } from '@graffiti/lib/server-only/team/get-member-roles';
import { isOrganisationRoleWithinUserHierarchy } from '@graffiti/lib/utils/organisations';
import { and, eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZDeleteOrganisationGroupRequestSchema,
  ZDeleteOrganisationGroupResponseSchema,
} from './delete-organisation-group.types';

export const deleteOrganisationGroupRoute = authenticatedProcedure
  .input(ZDeleteOrganisationGroupRequestSchema)
  .output(ZDeleteOrganisationGroupResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { groupId, organisationId } = input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        groupId,
        organisationId,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: (organisation) =>
        buildOrganisationAccessCondition(organisation, {
          organisationId,
          userId: user.id,
          roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
        }),
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.UNAUTHORIZED);
    }

    const group = await db.query.organisationGroups.findFirst({
      where: and(eq(organisationGroups.id, groupId), eq(organisationGroups.organisationId, organisationId)),
    });

    if (!group) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Organisation group not found',
      });
    }

    if (
      group.type === OrganisationGroupType.INTERNAL_ORGANISATION ||
      group.type === OrganisationGroupType.INTERNAL_TEAM
    ) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You are not allowed to delete internal groups',
      });
    }

    const currentUserOrganisationRole = await getMemberOrganisationRole({
      organisationId,
      reference: {
        type: 'User',
        id: user.id,
      },
    });

    // A user cannot delete a group whose role is higher than their own
    // (e.g. a manager deleting an admin-role group).
    if (!isOrganisationRoleWithinUserHierarchy(currentUserOrganisationRole, group.organisationRole)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You are not allowed to delete this organisation group',
      });
    }

    await db
      .delete(organisationGroups)
      .where(and(eq(organisationGroups.id, groupId), eq(organisationGroups.organisationId, organisation.id)));
  });
