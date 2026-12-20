import { db } from '@graffiti/db';
import type { OrganisationMemberRole } from '@graffiti/db/enums';
import { OrganisationGroupType, OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites, organisationGroupMembers, organisationMembers } from '@graffiti/db/schema';
import type { OrganisationGroup } from '@graffiti/db/types';
import { and, eq, ne } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobs } from '../../jobs/client';
import { generateDatabaseId } from '../../universal/id';
import { findUserByProvidedEmail } from '../user/find-user-by-provided-email';

export type AcceptOrganisationInvitationOptions = {
  token: string;
};

export const acceptOrganisationInvitation = async ({ token }: AcceptOrganisationInvitationOptions) => {
  const organisationMemberInvite = await db.query.organisationMemberInvites.findFirst({
    where: and(
      eq(organisationMemberInvites.token, token),
      ne(organisationMemberInvites.status, OrganisationMemberInviteStatus.DECLINED),
    ),
    with: {
      organisation: {
        with: {
          groups: true,
        },
      },
    },
  });

  if (!organisationMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  if (organisationMemberInvite.status === OrganisationMemberInviteStatus.ACCEPTED) {
    return;
  }

  const user = await findUserByProvidedEmail({ email: organisationMemberInvite.email });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'User must exist to accept an organisation invitation',
    });
  }

  const { organisation } = organisationMemberInvite;

  const isUserPartOfOrganisation = await db.query.organisationMembers.findFirst({
    where: and(eq(organisationMembers.userId, user.id), eq(organisationMembers.organisationId, organisation.id)),
  });

  if (isUserPartOfOrganisation) {
    return;
  }

  // Todo: Logging
  await addUserToOrganisation({
    userId: user.id,
    organisationId: organisation.id,
    organisationGroups: organisation.groups,
    organisationMemberRole: organisationMemberInvite.organisationRole,
  });

  await db
    .update(organisationMemberInvites)
    .set({
      status: OrganisationMemberInviteStatus.ACCEPTED,
    })
    .where(eq(organisationMemberInvites.id, organisationMemberInvite.id));
};

export const addUserToOrganisation = async ({
  userId,
  organisationId,
  organisationGroups,
  organisationMemberRole,
  bypassEmail = false,
}: {
  userId: number;
  organisationId: string;
  organisationGroups: Array<OrganisationGroup>;
  organisationMemberRole: OrganisationMemberRole;
  bypassEmail?: boolean;
}) => {
  const organisationGroupToUse = organisationGroups.find(
    (group) =>
      group.type === OrganisationGroupType.INTERNAL_ORGANISATION && group.organisationRole === organisationMemberRole,
  );

  if (!organisationGroupToUse) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Organisation group not found',
    });
  }

  await db.transaction(async (tx) => {
    const memberId = generateDatabaseId('member');

    await tx.insert(organisationMembers).values({
      id: memberId,
      userId,
      organisationId,
    });

    await tx.insert(organisationGroupMembers).values({
      id: generateDatabaseId('group_member'),
      groupId: organisationGroupToUse.id,
      organisationMemberId: memberId,
    });
  });

  if (!bypassEmail) {
    await jobs.triggerJob({
      name: 'send.organisation-member-joined.email',
      payload: {
        organisationId,
        memberUserId: userId,
      },
    });
  }
};
