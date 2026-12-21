import { db } from '@graffiti/db';
import type { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { and, eq } from 'drizzle-orm';

type GetOrganisationMemberInvitesForEmailOptions = {
  /**
   * The signed-in user's email: they see the invites sent to it, tokens included, and nobody else's.
   */
  email: string;
  status?: OrganisationMemberInviteStatus;
};

/**
 * The organisation invites sent to an email, each with the organisation that sent it.
 */
export const getOrganisationMemberInvitesForEmail = async ({
  email,
  status,
}: GetOrganisationMemberInvitesForEmailOptions) =>
  await db.query.organisationMemberInvites.findMany({
    where: and(
      eq(organisationMemberInvites.email, email),
      status === undefined ? undefined : eq(organisationMemberInvites.status, status),
    ),
    with: {
      organisation: {
        columns: {
          id: true,
          name: true,
          url: true,
          avatarImageId: true,
        },
      },
    },
  });
