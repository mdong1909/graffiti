import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { HTTPException } from "hono/http-exception";

import { requireSession } from "./require-session";
import { hasActivePermission } from "./team/get-active-roles";

type SessionContext = Parameters<typeof requireSession>[0] & {
  redirect: (location: string) => Response;
};

/**
 * The signed-in person for a page loader that needs `permission`, such as the admin pages. A signed-out visitor goes
 * to `/signin` and anyone else without the permission goes to `/`, as the section middleware does.
 *
 * `middleware/02.sections.ts` already closes `/admin`, but a loader can also be reached on its own
 * by a client navigation, so each one checks again.
 */
export const requirePermission = async (
  c: SessionContext,
  permission: Permission,
): Promise<SessionState> => {
  const state = requireSession(c);

  if (!(await hasActivePermission(state.user.id, permission))) {
    throw new HTTPException(302, { res: c.redirect("/") });
  }

  return state;
};
