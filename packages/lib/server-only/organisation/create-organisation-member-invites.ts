import { db } from '@graffiti/db';
import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import type { Organisation } from '@graffiti/db/types';
import { OrganisationInviteEmailTemplate } from '@graffiti/email/templates/organisation-invite';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { isOrganisationRoleWithinUserHierarchy } from '@graffiti/lib/utils/organisations';
import type { TCreateOrganisationMemberInvitesRequestSchema } from '@graffiti/trpc/server/organisation-router/create-organisation-member-invites.types';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { createElement } from 'react';

import { generateDatabaseId } from '../../universal/id';
import { logger } from '../../utils/logger';
import { renderEmail } from '../../utils/render-email';
import { getEmailContext } from '../email/get-email-context';
import { getMemberOrganisationRole } from '../team/get-member-roles';
import { buildOrganisationAccessCondition } from './organisation-access';

export type CreateOrganisationMemberInvitesOptions = {
  userId: number;
  userName: string;
  organisationId: string;
  invitations: TCreateOrganisationMemberInvitesRequestSchema['invitations'];
};

/**
 * Invite organisation members via email to join a organisation.
 */
export const createOrganisationMemberInvites = async ({
  userId,
  userName,
  organisationId,
  invitations,
}: CreateOrganisationMemberInvitesOptions): Promise<void> => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      members: {
        columns: {},
        with: {
          user: {
            columns: {
              id: true,
              email: true,
            },
          },
        },
      },
      invites: {
        where: eq(organisationMemberInvites.status, OrganisationMemberInviteStatus.PENDING),
      },
      organisationGlobalSettings: true,
    },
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

  const organisationMemberEmails = new Set(organisation.members.map((member) => member.user.email.toLowerCase()));
  const organisationMemberInviteEmails = new Set(organisation.invites.map((invite) => invite.email));

  const usersToInvite = invitations.filter((invitation) => {
    // Filter out users that are already members of the organisation.
    if (organisationMemberEmails.has(invitation.email)) {
      return false;
    }

    // Filter out users that have already been invited to the organisation.
    if (organisationMemberInviteEmails.has(invitation.email)) {
      return false;
    }

    return true;
  });

  const unauthorizedRoleAccess = usersToInvite.some(
    ({ organisationRole }) => !isOrganisationRoleWithinUserHierarchy(currentOrganisationMemberRole, organisationRole),
  );

  if (unauthorizedRoleAccess) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'User does not have permission to set high level roles',
    });
  }

  const invitesToCreate: Array<typeof organisationMemberInvites.$inferInsert> = usersToInvite.map(
    ({ email, organisationRole }) => ({
      id: generateDatabaseId('member_invite'),
      email,
      organisationId,
      organisationRole,
      token: nanoid(32),
    }),
  );

  if (invitesToCreate.length > 0) {
    await db.insert(organisationMemberInvites).values(invitesToCreate);
  }

  const sendEmailResult = await Promise.allSettled(
    invitesToCreate.map(async ({ email, token }) =>
      sendOrganisationMemberInviteEmail({
        email,
        token,
        organisation,
        senderName: userName,
      }),
    ),
  );

  const sendEmailResultErrorList = sendEmailResult.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );

  if (sendEmailResultErrorList.length > 0) {
    logger.error(JSON.stringify(sendEmailResultErrorList));

    throw new AppError('EmailDeliveryFailed', {
      message: 'Failed to send invite emails to one or more users.',
      userMessage: `Failed to send invites to ${sendEmailResultErrorList.length}/${invitesToCreate.length} users.`,
    });
  }
};

type SendOrganisationMemberInviteEmailOptions = {
  email: string;
  senderName: string;
  token: string;
  organisation: Pick<Organisation, 'id' | 'name'>;
};

/**
 * Send an email to a user inviting them to join a organisation.
 */
export const sendOrganisationMemberInviteEmail = async ({
  email,
  senderName,
  token,
  organisation,
}: SendOrganisationMemberInviteEmailOptions) => {
  const template = createElement(OrganisationInviteEmailTemplate, {
    assetBaseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    baseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    senderName,
    token,
    organisationName: organisation.name,
  });

  const { branding, senderEmail, emailsDisabled, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'organisation',
      organisationId: organisation.id,
    },
  });

  // Member invites can be sent to anyone, so block them when the organisation has email
  // sending disabled.
  if (emailsDisabled) {
    return;
  }

  const [html, text] = await Promise.all([
    renderEmail(template, {
      branding,
    }),
    renderEmail(template, {
      branding,
      plainText: true,
    }),
  ]);

  await emailTransport.sendMail({
    to: email,
    from: senderEmail,
    subject: `You have been invited to join ${organisation.name} on Graffiti`,
    html,
    text,
  });
};
