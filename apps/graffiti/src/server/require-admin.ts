import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { isAdmin } from "@graffiti/shared/utils/is-admin.ts";
import { HTTPException } from "hono/http-exception";

import { requireSession } from "./require-session";

type SessionContext = Parameters<typeof requireSession>[0] & {
  redirect: (location: string) => Response;
};

/**
 * The signed-in admin for an admin page loader. A signed-out visitor goes to `/signin` and a
 * signed-in user without the admin role goes to `/`, as the section middleware does.
 *
 * `middleware/02.sections.ts` already closes `/admin`, but a loader can also be reached on its own
 * by a client navigation, so each one checks again.
 */
export const requireAdmin = (c: SessionContext): SessionState => {
  const state = requireSession(c);

  if (!isAdmin(state.user)) {
    throw new HTTPException(302, { res: c.redirect("/") });
  }

  return state;
};
