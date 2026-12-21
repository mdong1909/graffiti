import { db } from '@graffiti/db';
import { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationGroups, organisationMembers, organisations } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { TAdminOrganisationRoleSelection } from '../../types/admin/organisation';
import { generateDatabaseId } from '../../universal/id';
import { logger } from '../../utils/logger';
import { getHighestOrganisationRoleInGroup } from '../../utils/organisations';

type AdminUpdateOrganisationMemberRoleOptions = {
  organisationId: string;
  userId: number;
  role: TAdminOrganisationRoleSelection;
};

/**
 * Updates an organisation member's role as an admin, bypassing the usual role hierarchy. `OWNER` transfers
 * ownership and makes the member an admin.
 */
export const adminUpdateOrganisationMemberRole = async ({
  organisationId,
  userId,
  role,
}: AdminUpdateOrganisationMemberRoleOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
    with: {
      groups: {
        where: eq(organisationGroups.type, OrganisationGroupType.INTERNAL_ORGANISATION),
      },
      members: {
        where: eq(organisationMembers.userId, userId),
        with: {
          organisationGroupMembers: {
            with: {
              group: true,
            },
          },
        },
      },
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found',
    });
  }

  const [member] = organisation.members;

  if (!member) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User is not a member of this organisation',
    });
  }

  const currentOrganisationRole = getHighestOrganisationRoleInGroup(
    member.organisationGroupMembers.flatMap((member) => member.group),
  );

  if (role === 'OWNER') {
    if (organisation.ownerUserId === userId) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'User is already the owner of this organisation',
      });
    }

    const currentMemberGroup = organisation.groups.find((group) => group.organisationRole === currentOrganisationRole);

    const adminGroup = organisation.groups.find((group) => group.organisationRole === OrganisationMemberRole.ADMIN);

    if (!currentMemberGroup) {
      logger.error({
        message: '[CRITICAL]: Missing internal group',
        organisationId,
        userId,
        role: currentOrganisationRole,
      });

      throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
        message: 'Current member group not found',
      });
    }

    if (!adminGroup) {
      logger.error({
        message: '[CRITICAL]: Missing internal group',
        organisationId,
        userId,
        targetRole: 'ADMIN',
      });

      throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
        message: 'Admin group not found',
      });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(organisations)
        .set({
          ownerUserId: userId,
        })
        .where(eq(organisations.id, organisationId));

      if (currentOrganisationRole !== OrganisationMemberRole.ADMIN) {
        await tx
          .delete(organisationGroupMembers)
          .where(
            and(
              eq(organisationGroupMembers.organisationMemberId, member.id),
              eq(organisationGroupMembers.groupId, currentMemberGroup.id),
            ),
          );

        await tx.insert(organisationGroupMembers).values({
          id: generateDatabaseId('group_member'),
          organisationMemberId: member.id,
          groupId: adminGroup.id,
        });
      }
    });

    return;
  }

  const targetRole = role;

  if (currentOrganisationRole === targetRole) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'User already has this role',
    });
  }

  if (userId === organisation.ownerUserId && targetRole !== OrganisationMemberRole.ADMIN) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Organisation owner must be an admin. Transfer ownership first.',
    });
  }

  const currentMemberGroup = organisation.groups.find((group) => group.organisationRole === currentOrganisationRole);

  const newMemberGroup = organisation.groups.find((group) => group.organisationRole === targetRole);

  if (!currentMemberGroup) {
    logger.error({
      message: '[CRITICAL]: Missing internal group',
      organisationId,
      userId,
      role: currentOrganisationRole,
    });

    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Current member group not found',
    });
  }

  if (!newMemberGroup) {
    logger.error({
      message: '[CRITICAL]: Missing internal group',
      organisationId,
      userId,
      targetRole,
    });

    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'New member group not found',
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(organisationGroupMembers)
      .where(
        and(
          eq(organisationGroupMembers.organisationMemberId, member.id),
          eq(organisationGroupMembers.groupId, currentMemberGroup.id),
        ),
      );

    await tx.insert(organisationGroupMembers).values({
      id: generateDatabaseId('group_member'),
      organisationMemberId: member.id,
      groupId: newMemberGroup.id,
    });
  });
};
