import {
  ORGANISATION_MEMBER_ROLE_HIERARCHY,
  ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP,
} from '@graffiti/lib/constants/organisations';

import { db } from '@graffiti/db';
import { envelopes, organisationGroupMembers, organisationGroups, organisationMembers } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobs } from '@graffiti/lib/jobs/client';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import {
  getHighestOrganisationRoleInGroup,
  isOrganisationRoleWithinUserHierarchy,
} from '@graffiti/lib/utils/organisations';
import { and, eq, inArray, ne, notExists, notInArray } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZDeleteOrganisationMembersRequestSchema,
  ZDeleteOrganisationMembersResponseSchema,
} from './delete-organisation-members.types';

export const deleteOrganisationMembersRoute = authenticatedProcedure
  //   .meta(deleteOrganisationMembersMeta)
  .input(ZDeleteOrganisationMembersRequestSchema)
  .output(ZDeleteOrganisationMembersResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { organisationId, organisationMemberIds } = input;
    const userId = ctx.user.id;

    ctx.logger.info({
      input: {
        organisationId,
        organisationMemberIds,
      },
    });

    await deleteOrganisationMembers({
      userId,
      organisationId,
      organisationMemberIds,
    });
  });

type DeleteOrganisationMembersProps = {
  userId: number;
  organisationId: string;
  organisationMemberIds: Array<string>;
};

export const deleteOrganisationMembers = async ({
  userId,
  organisationId,
  organisationMemberIds,
}: DeleteOrganisationMembersProps) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      teams: {
        columns: {
          id: true,
        },
      },
      members: {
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
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const membersToDelete = organisation.members.filter((member) => organisationMemberIds.includes(member.id));

  const currentUserMember = organisation.members.find((member) => member.userId === userId);

  if (!currentUserMember) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const currentUserOrganisationRole = getHighestOrganisationRoleInGroup(
    currentUserMember.organisationGroupMembers.map(({ group }) => group),
  );

  // The roles the current user is allowed to act on (their own role and below).
  const manageableOrganisationRoles = ORGANISATION_MEMBER_ROLE_HIERARCHY[currentUserOrganisationRole];

  for (const member of membersToDelete) {
    // The organisation owner can never be removed via this route. Ownership must
    // be transferred first (mirrors the admin and update-member routes).
    if (member.userId === organisation.ownerUserId) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'Cannot remove the organisation owner',
      });
    }

    const memberOrganisationRole = getHighestOrganisationRoleInGroup(
      member.organisationGroupMembers.map(({ group }) => group),
    );

    // A user cannot remove a member whose role is higher than their own
    // (e.g. a manager removing an admin).
    if (!isOrganisationRoleWithinUserHierarchy(currentUserOrganisationRole, memberOrganisationRole)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'Cannot remove a member with a higher role',
      });
    }
  }

  const removedUserIds = membersToDelete.map((member) => member.userId);
  const teamIds = organisation.teams.map((team) => team.id);

  await db.transaction(async (tx) => {
    // Removing an OrganisationMember cascades the user out of every team in
    // the org via OrganisationGroupMember, but their authored Envelope rows
    // still reference them. Reassign those to the org owner so they remain
    // reachable after the member loses access (mirrors delete-user.ts).
    if (removedUserIds.length > 0 && teamIds.length > 0) {
      await tx
        .update(envelopes)
        .set({
          userId: organisation.ownerUserId,
        })
        .where(and(inArray(envelopes.userId, removedUserIds), inArray(envelopes.teamId, teamIds)));
    }

    await tx.delete(organisationMembers).where(
      and(
        inArray(organisationMembers.id, organisationMemberIds),
        eq(organisationMembers.organisationId, organisationId),
        ne(organisationMembers.userId, organisation.ownerUserId),
        notExists(
          tx
            .select({ id: organisationGroupMembers.id })
            .from(organisationGroupMembers)
            .innerJoin(organisationGroups, eq(organisationGroups.id, organisationGroupMembers.groupId))
            .where(
              and(
                eq(organisationGroupMembers.organisationMemberId, organisationMembers.id),
                notInArray(organisationGroups.organisationRole, manageableOrganisationRoles),
              ),
            ),
        ),
      ),
    );
  });

  for (const member of membersToDelete) {
    await jobs.triggerJob({
      name: 'send.organisation-member-left.email',
      payload: {
        organisationId,
        memberUserId: member.userId,
      },
    });
  }
};
