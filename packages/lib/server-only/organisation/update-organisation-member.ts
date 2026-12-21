import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { organisationGroupMembers } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { generateDatabaseId } from '../../universal/id';
import { getHighestOrganisationRoleInGroup, isOrganisationRoleWithinUserHierarchy } from '../../utils/organisations';
import { buildOrganisationAccessCondition } from './organisation-access';

import { logger } from '../../utils/logger';

import type { OrganisationMemberRole } from '@graffiti/db/enums';

type UpdateOrganisationMemberOptions = {
  userId: number;
  organisationId: string;
  organisationMemberId: string;
  role: OrganisationMemberRole;
};

/**
 * Moves a member to another internal organisation role. Only managers may, and never for the owner, a member above them, or to a role above their own.
 */
export const updateOrganisationMember = async ({
  userId,
  organisationId,
  organisationMemberId,
  role,
}: UpdateOrganisationMemberOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      groups: {
        where: (group) => eq(group.type, OrganisationGroupType.INTERNAL_ORGANISATION),
      },
      members: {
        with: {
          organisationGroupMembers: {
            with: {
              group: true,
            },
          },
          user: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation not found' });
  }

  const currentUser = organisation.members.find((member) => member.userId === userId);

  const organisationMemberToUpdate = organisation.members.find((member) => member.id === organisationMemberId);

  if (!organisationMemberToUpdate || !currentUser) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation member does not exist' });
  }

  if (organisationMemberToUpdate.userId === organisation.ownerUserId) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, { message: 'Cannot update the owner' });
  }

  const currentUserOrganisationRoles = currentUser.organisationGroupMembers.filter(
    ({ group }) => group.type === OrganisationGroupType.INTERNAL_ORGANISATION,
  );

  if (currentUserOrganisationRoles.length !== 1) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Current user has multiple internal organisation roles',
    });
  }

  const currentUserOrganisationRole = currentUserOrganisationRoles[0].group.organisationRole;
  const currentMemberToUpdateOrganisationRole = getHighestOrganisationRoleInGroup(
    organisationMemberToUpdate.organisationGroupMembers.flatMap((member) => member.group),
  );

  const isMemberToUpdateHigherRole = !isOrganisationRoleWithinUserHierarchy(
    currentUserOrganisationRole,
    currentMemberToUpdateOrganisationRole,
  );

  if (isMemberToUpdateHigherRole) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Cannot update a member with a higher role',
    });
  }

  const isNewMemberRoleHigherThanCurrentRole = !isOrganisationRoleWithinUserHierarchy(
    currentUserOrganisationRole,
    role,
  );

  if (isNewMemberRoleHigherThanCurrentRole) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Cannot give a member a role higher than the user initating the update',
    });
  }

  const currentMemberGroup = organisation.groups.find(
    (group) => group.organisationRole === currentMemberToUpdateOrganisationRole,
  );

  const newMemberGroup = organisation.groups.find((group) => group.organisationRole === role);

  if (!currentMemberGroup) {
    logger.error('[CRITICAL]: Missing internal group');

    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Current member group not found',
    });
  }

  if (!newMemberGroup) {
    logger.error('[CRITICAL]: Missing internal group');

    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'New member group not found',
    });
  }

  // Switch member to new internal group role.
  await db.transaction(async (tx) => {
    await tx
      .delete(organisationGroupMembers)
      .where(
        and(
          eq(organisationGroupMembers.organisationMemberId, organisationMemberToUpdate.id),
          eq(organisationGroupMembers.groupId, currentMemberGroup.id),
        ),
      );

    await tx.insert(organisationGroupMembers).values({
      id: generateDatabaseId('group_member'),
      organisationMemberId: organisationMemberToUpdate.id,
      groupId: newMemberGroup.id,
    });
  });
};
