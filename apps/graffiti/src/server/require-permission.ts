import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { HTTPException } from "hono/http-exception";

import { requireSession } from "./require-session";
import { getActiveTeam } from "./team/get-active-team";
import type { ActiveTeam } from "./team/get-active-team";

type SessionContext = Parameters<typeof requireSession>[0];

/**
 * The signed-in person and their team, for the loader of a page that needs `permission`, or any one of several: a tool's pages and the estate's
 * settings. A signed-out visitor goes to `/signin`. Anyone without the permission, or without a
 * team, goes to `/`, which sends them to what they may open.
 *
 * `middleware/02.sections.ts` only asks for a session, and a loader can also be reached on its own by a client
 * navigation, so each one checks.
 */
export const requirePermission = async (
  c: SessionContext,
  permission: Permission | ReadonlyArray<Permission>,
): Promise<SessionState & { team: ActiveTeam }> => {
  const state = requireSession(c);

  const team = await getActiveTeam(state.user.id);

  const permissions = typeof permission === "string" ? [permission] : permission;

  if (!team || !permissions.some((each) => hasPermission(team.access, each))) {
    throw new HTTPException(302, { res: c.redirect("/") });
  }

  return {
    ...state,
    team,
  };
};
