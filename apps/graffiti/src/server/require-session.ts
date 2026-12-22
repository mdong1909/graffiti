import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { getSession, requireAuth } from "void/auth";

import { toSessionState } from "../shared/session-state";
import { getSignInPath } from "./sign-in-path";

type AuthContext = Parameters<typeof requireAuth>[0];

/**
 * The signed-in session for a page loader or action. A signed-out visitor is redirected to
 * `/signin` and the rest of the handler does not run.
 *
 * Section middleware already guards `/settings`, `/admin` and every tool, but a page's own loader
 * and action must call this too: middleware never covers a page outside those prefixes.
 */
export const requireSession = (c: AuthContext): SessionState => {
  requireAuth(c, {
    throwRedirect: getSignInPath(c.req),
  });

  const state = toSessionState(getSession());

  if (!state) {
    throw new Error("requireAuth passed without a session");
  }

  return state;
};

/**
 * The signed-in session, or `null` for a visitor who is signed out.
 */
export const getOptionalSessionState = (): SessionState | null => {
  return toSessionState(getSession());
};
