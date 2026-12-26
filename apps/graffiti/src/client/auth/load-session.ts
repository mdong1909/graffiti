import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { auth } from "void/client";

import { toSessionState } from "../../shared/session-state";

/**
 * Reads the signed-in session through Better Auth's client for `SessionProvider`'s background
 * refresh. `undefined` when it couldn't be read, which doesn't mean that the person is signed out.
 */
export const loadSession = async (): Promise<SessionState | null | undefined> => {
  const { data, error } = await auth.getSession();

  if (error) {
    return undefined;
  }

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
