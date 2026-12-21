import { db } from '@graffiti/db';
import { OrganisationGroupType } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationGroups, organisations } from '@graffiti/db/schema';
import { and, eq, exists, inArray } from 'drizzle-orm';
import { unique } from 'remeda';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { generateDatabaseId } from '../../universal/id';
import { isOrganisationRoleWithinUserHierarchy } from '../../utils/organisations';
import { getMemberOrganisationRole } from '../team/get-member-roles';
import { buildOrganisationAccessCondition } from './organisation-access';

import type { TUpdateOrganisationGroupRequest } from '../../types/organisation/update-organisation-group';

type UpdateOrganisationGroupOptions = {
  userId: number;
  id: string;
  data: Omit<TUpdateOrganisationGroupRequest, 'id'>;
};

/**
 * Renames a custom group, changes its role or replaces its members, for managers of its organisation, within their own role.
 */
export const updateOrganisationGroup = async ({ userId, id, data }: UpdateOrganisationGroupOptions) => {
  const organisationGroup = await db.query.organisationGroups.findFirst({
    where: (group) =>
      and(
        eq(group.id, id),
        exists(
          db
            .select({ id: organisations.id })
            .from(organisations)
            .where(
              and(
                eq(organisations.id, group.organisationId),
                buildOrganisationAccessCondition(organisations, {
                  organisationId: undefined,
                  userId,
                  roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
                }),
              ),
            ),
        ),
      ),
    with: {
      organisationGroupMembers: true,
      organisation: {
        with: {
          members: {
            columns: {
              id: true,
            },
          },
        },
      },
    },
  });

  if (!organisationGroup) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation group not found',
    });
  }

  if (organisationGroup.type === OrganisationGroupType.INTERNAL_ORGANISATION) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to update internal organisation groups',
    });
  }

  const currentUserOrganisationRole = await getMemberOrganisationRole({
    organisationId: organisationGroup.organisationId,
    reference: {
      type: 'User',
      id: userId,
    },
  });

  if (!isOrganisationRoleWithinUserHierarchy(currentUserOrganisationRole, organisationGroup.organisationRole)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to update this organisation group',
    });
  }

  if (
    data.organisationRole &&
    !isOrganisationRoleWithinUserHierarchy(currentUserOrganisationRole, data.organisationRole)
  ) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to set an organisation role higher than your own',
    });
  }

  const groupMemberIds = unique(data.memberIds || []);

  // Validate that members belong to the same organisation as the group.
  groupMemberIds.forEach((memberId) => {
    const member = organisationGroup.organisation.members.find(({ id }) => id === memberId);

    if (!member) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }
  });

  const membersToDelete = organisationGroup.organisationGroupMembers.filter(
    (member) => !groupMemberIds.includes(member.organisationMemberId),
  );

  const membersToCreate = groupMemberIds.filter(
    (id) => !organisationGroup.organisationGroupMembers.some((member) => member.organisationMemberId === id),
  );

  await db.transaction(async (tx) => {
    if (data.organisationRole !== undefined || data.name !== undefined) {
      await tx
        .update(organisationGroups)
        .set({
          organisationRole: data.organisationRole,
          name: data.name,
        })
        .where(eq(organisationGroups.id, id));
    }

    // Only run deletion if memberIds is defined.
    if (data.memberIds && membersToDelete.length > 0) {
      await tx.delete(organisationGroupMembers).where(
        and(
          eq(organisationGroupMembers.groupId, organisationGroup.id),
          inArray(
            organisationGroupMembers.organisationMemberId,
            membersToDelete.map((m) => m.organisationMemberId),
          ),
        ),
      );
    }

    // Only run creation if memberIds is defined.
    if (data.memberIds && membersToCreate.length > 0) {
      await tx.insert(organisationGroupMembers).values(
        membersToCreate.map((id) => ({
          id: generateDatabaseId('group_member'),
          groupId: organisationGroup.id,
          organisationMemberId: id,
        })),
      );
    }
  });
};
