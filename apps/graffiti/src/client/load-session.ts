import type { SessionState } from '@graffiti/lib/types/session-user';
import { auth } from 'void/client';

import { toSessionState } from '../shared/session-state';

/**
 * Reads the signed-in session through Better Auth's client for `SessionProvider`'s background
 * refresh.
 */
export const loadSession = async (): Promise<SessionState | null> => {
  const { data } = await auth.getSession();

  if (!data) {
    return null;
  }

  return toSessionState({
    ...data,
    session: {
      ...data.session,
      expiresAt: new Date(data.session.expiresAt),
    },
  });
};
