import { db } from '@graffiti/db';
import { OrganisationMemberInviteStatus } from '@graffiti/db/enums';
import { organisationMemberInvites } from '@graffiti/db/schema';
import { findUserByProvidedEmail } from '@graffiti/lib/server-only/user/find-user-by-provided-email';
import { eq } from 'drizzle-orm';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { getOptionalSessionState } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Organisation invitation' }));

export const loader = defineHandler(async (c) => {
  const token = c.req.param('token');

  if (!token) {
    return { state: 'InvalidLink' } as const;
  }

  const organisationMemberInvite = await db.query.organisationMemberInvites.findFirst({
    where: eq(organisationMemberInvites.token, token),
    with: {
      organisation: {
        columns: {
          name: true,
        },
      },
    },
  });

  if (!organisationMemberInvite) {
    return { state: 'InvalidLink' } as const;
  }

  const organisationName = organisationMemberInvite.organisation.name;

  if (organisationMemberInvite.status === OrganisationMemberInviteStatus.ACCEPTED) {
    return { state: 'AlreadyAccepted', organisationName } as const;
  }

  if (organisationMemberInvite.status === OrganisationMemberInviteStatus.DECLINED) {
    return { state: 'AlreadyDeclined', organisationName } as const;
  }

  const user = await findUserByProvidedEmail({ email: organisationMemberInvite.email });

  return {
    state: 'Pending',
    token: organisationMemberInvite.token,
    email: organisationMemberInvite.email,
    organisationName,
    userExists: user !== null,
    isSessionUserTheInvitedUser: user !== null && user.id === getOptionalSessionState()?.user.id,
    actionIsDecline: c.req.query('action') === 'decline',
  } as const;
});
