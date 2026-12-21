import { db } from '@graffiti/db';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { and, eq, inArray } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { isOrganisationRoleWithinUserHierarchy } from '../../utils/organisations';
import { getMemberOrganisationRole } from '../team/get-member-roles';
import { buildOrganisationAccessCondition } from './organisation-access';

type DeleteOrganisationMemberInvitesOptions = {
  userId: number;
  organisationId: string;
  invitationIds: Array<string>;
};

/**
 * Deletes invites of the organisation, for its managers, refusing all of them if one is for a role above the caller's.
 */
export const deleteOrganisationMemberInvites = async ({
  userId,
  organisationId,
  invitationIds,
}: DeleteOrganisationMemberInvitesOptions) => {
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
};
