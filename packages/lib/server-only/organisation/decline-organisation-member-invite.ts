import { db } from '@graffiti/db';
import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { AppError, AppErrorCode } from '../../errors/app-error';

type DeclineOrganisationMemberInviteOptions = {
  token: string;
};

/**
 * Marks the invite with this token declined. Anyone holding the token may, signed in or not.
 */
export const declineOrganisationMemberInvite = async ({ token }: DeclineOrganisationMemberInviteOptions) => {
  const organisationMemberInvite = await db.query.organisationMemberInvites.findFirst({
    where: eq(organisationMemberInvites.token, token),
  });

  if (!organisationMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db
    .update(organisationMemberInvites)
    .set({
      status: OrganisationMemberInviteStatus.DECLINED,
    })
    .where(eq(organisationMemberInvites.id, organisationMemberInvite.id));

  // TODO: notify the team owner
};
