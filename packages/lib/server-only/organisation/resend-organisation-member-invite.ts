import { db } from '@graffiti/db';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { isOrganisationRoleWithinUserHierarchy } from '../../utils/organisations';
import { getMemberOrganisationRole } from '../team/get-member-roles';
import { sendOrganisationMemberInviteEmail } from './create-organisation-member-invites';
import { buildOrganisationAccessCondition } from './organisation-access';

type ResendOrganisationMemberInvitationOptions = {
  /**
   * The ID of the user who is initiating this action.
   */
  userId: number;

  /**
   * The name of the user who is initiating this action.
   */
  userName: string;

  /**
   * The ID of the organisation.
   */
  organisationId: string;

  /**
   * The IDs of the invitations to resend.
   */
  invitationId: string;
};

/**
 * Resend an email for a given member invite.
 */
export const resendOrganisationMemberInvitation = async ({
  userId,
  userName,
  organisationId,
  invitationId,
}: ResendOrganisationMemberInvitationOptions): Promise<void> => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      organisationGlobalSettings: true,
      invites: {
        where: eq(organisationMemberInvites.id, invitationId),
      },
    },
  });

  if (!organisation) {
    throw new AppError('OrganisationNotFound', {
      message: 'User is not a valid member of the team.',
      statusCode: 404,
    });
  }

  const invitation = organisation.invites[0];

  if (!invitation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Invitation does not exist',
    });
  }

  const currentUserOrganisationRole = await getMemberOrganisationRole({
    organisationId: organisation.id,
    reference: {
      type: 'User',
      id: userId,
    },
  });

  // A user cannot interact with an invitation that is not within their own hierarchy.
  if (!isOrganisationRoleWithinUserHierarchy(currentUserOrganisationRole, invitation.organisationRole)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You cannot resend an invite for a member with a higher role',
    });
  }

  await sendOrganisationMemberInviteEmail({
    email: invitation.email,
    token: invitation.token,
    senderName: userName,
    organisation,
  });
};
