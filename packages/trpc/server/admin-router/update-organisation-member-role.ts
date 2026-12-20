import { and, eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import { organisationGroupMembers, organisationGroups, organisationMembers, organisations } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { generateDatabaseId } from '@graffiti/lib/universal/id';
import { getHighestOrganisationRoleInGroup } from '@graffiti/lib/utils/organisations';

import { adminProcedure } from '../trpc';
import {
  ZUpdateOrganisationMemberRoleRequestSchema,
  ZUpdateOrganisationMemberRoleResponseSchema,
} from './update-organisation-member-role.types';

/**
 * Admin mutation to update organisation member role or transfer ownership.
 *
 * This mutation handles two scenarios:
 * 1. When role='OWNER': Transfers organisation ownership and promotes to ADMIN
 * 2. When role=ADMIN/MANAGER/MEMBER: Updates group membership
 *
 * Admin privileges bypass normal hierarchy restrictions.
 */
export const updateOrganisationMemberRoleRoute = adminProcedure
  .input(ZUpdateOrganisationMemberRoleRequestSchema)
  .output(ZUpdateOrganisationMemberRoleResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { organisationId, userId, role } = input;

    ctx.logger.info({
      input: {
        organisationId,
        userId,
        role,
      },
    });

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

      const currentMemberGroup = organisation.groups.find(
        (group) => group.organisationRole === currentOrganisationRole,
      );

      const adminGroup = organisation.groups.find((group) => group.organisationRole === OrganisationMemberRole.ADMIN);

      if (!currentMemberGroup) {
        ctx.logger.error({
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
        ctx.logger.error({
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
      ctx.logger.error({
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
      ctx.logger.error({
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
  });
