import { db } from '@graffiti/db';
import { TeamMemberInviteStatus } from '@graffiti/db/enums';
import { teamMemberInvites } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';

type DeclineTeamMemberInviteOptions = {
  token: string;
};

/**
 * Marks the invite with this token declined. Anyone holding the token may, signed in or not.
 */
export const declineTeamMemberInvite = async ({ token }: DeclineTeamMemberInviteOptions) => {
  const teamMemberInvite = await db.query.teamMemberInvites.findFirst({
    where: eq(teamMemberInvites.token, token),
  });

  if (!teamMemberInvite) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  await db
    .update(teamMemberInvites)
    .set({
      status: TeamMemberInviteStatus.DECLINED,
    })
    .where(eq(teamMemberInvites.id, teamMemberInvite.id));
};
