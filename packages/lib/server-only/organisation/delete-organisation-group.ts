import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { organisationGroups } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { isOrganisationRoleWithinUserHierarchy } from '../../utils/organisations';
import { getMemberOrganisationRole } from '../team/get-member-roles';
import { buildOrganisationAccessCondition } from './organisation-access';

type DeleteOrganisationGroupOptions = {
  userId: number;
  organisationId: string;
  groupId: string;
};

/**
 * Deletes a custom group, for managers of its organisation, when its role is not above their own.
 */
export const deleteOrganisationGroup = async ({ userId, organisationId, groupId }: DeleteOrganisationGroupOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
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
      id: userId,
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
};
