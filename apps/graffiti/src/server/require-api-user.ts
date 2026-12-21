import { assertUserNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import type { SessionUser } from '@graffiti/lib/types/session-user';
import { HTTPException } from 'hono/http-exception';
import { getSession, requireAuth } from 'void/auth';

import { toSessionState } from '../shared/session-state';

type AuthContext = Parameters<typeof requireAuth>[0];

/**
 * The signed-in user for an API route, as tRPC's `authenticatedProcedure` checked it: a 401 when signed out, and
 * the library's `ACCOUNT_DISABLED` error for a disabled (banned) user, whose session can outlive `disableUser`.
 */
export const requireApiUser = (c: AuthContext): SessionUser => {
  requireAuth(c);

  const state = toSessionState(getSession());

  if (!state) {
    throw new HTTPException(401);
  }

  assertUserNotDisabled(state.user);

  return state.user;
};
