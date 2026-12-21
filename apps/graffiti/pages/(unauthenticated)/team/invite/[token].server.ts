import { db } from '@graffiti/db';
import { TeamMemberInviteStatus } from '@graffiti/db/enums';
import { teamMemberInvites } from '@graffiti/db/schema';
import { findUserByProvidedEmail } from '@graffiti/lib/server-only/user/find-user-by-provided-email';
import { eq } from 'drizzle-orm';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { getOptionalSessionState } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Team invitation' }));

export const loader = defineHandler(async (c) => {
  const token = c.req.param('token');

  if (!token) {
    return { state: 'InvalidLink' } as const;
  }

  const teamMemberInvite = await db.query.teamMemberInvites.findFirst({
    where: eq(teamMemberInvites.token, token),
    with: {
      team: {
        columns: {
          name: true,
        },
      },
    },
  });

  if (!teamMemberInvite) {
    return { state: 'InvalidLink' } as const;
  }

  const teamName = teamMemberInvite.team.name;

  if (teamMemberInvite.status === TeamMemberInviteStatus.ACCEPTED) {
    return { state: 'AlreadyAccepted', teamName } as const;
  }

  if (teamMemberInvite.status === TeamMemberInviteStatus.DECLINED) {
    return { state: 'AlreadyDeclined', teamName } as const;
  }

  const user = await findUserByProvidedEmail({ email: teamMemberInvite.email });

  return {
    state: 'Pending',
    token: teamMemberInvite.token,
    email: teamMemberInvite.email,
    teamName,
    userExists: user !== null,
    isSessionUserTheInvitedUser: user !== null && user.id === getOptionalSessionState()?.user.id,
    actionIsDecline: c.req.query('action') === 'decline',
  } as const;
});
