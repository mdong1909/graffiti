import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationGroups } from '@graffiti/db/schema';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { generateDatabaseId } from '../../universal/id';
import { isOrganisationRoleWithinUserHierarchy } from '../../utils/organisations';
import { getMemberOrganisationRole } from '../team/get-member-roles';
import { buildOrganisationAccessCondition } from './organisation-access';

import type { OrganisationMemberRole } from '@graffiti/db/enums';

type CreateOrganisationGroupOptions = {
  userId: number;
  organisationId: string;
  organisationRole: OrganisationMemberRole;
  name: string;
  memberIds: Array<string>;
};

/**
 * Creates a custom group of organisation members, for managers, with a role no higher than their own.
 */
export const createOrganisationGroup = async ({
  userId,
  organisationId,
  organisationRole,
  name,
  memberIds,
}: CreateOrganisationGroupOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      groups: true,
      members: {
        with: {
          user: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const currentUserOrganisationRole = await getMemberOrganisationRole({
    organisationId,
    reference: {
      type: 'User',
      id: userId,
    },
  });

  if (!isOrganisationRoleWithinUserHierarchy(currentUserOrganisationRole, organisationRole)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to create this organisation group',
    });
  }

  // Validate that members exist in the organisation.
  memberIds.forEach((memberId) => {
    const member = organisation.members.find(({ id }) => id === memberId);

    if (!member) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }
  });

  await db.transaction(async (tx) => {
    const [group] = await tx
      .insert(organisationGroups)
      .values({
        id: generateDatabaseId('org_group'),
        organisationId,
        name,
        type: OrganisationGroupType.CUSTOM,
        organisationRole,
      })
      .returning();

    if (memberIds.length > 0) {
      await tx.insert(organisationGroupMembers).values(
        memberIds.map((memberId) => ({
          id: generateDatabaseId('group_member'),
          organisationMemberId: memberId,
          groupId: group.id,
        })),
      );
    }

    return group;
  });
};
