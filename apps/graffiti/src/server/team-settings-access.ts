import { getTeamByUrl } from "@graffiti/lib/server-only/team/get-team";
import type { TGetTeamByUrlResponse } from "@graffiti/lib/server-only/team/get-team";
import type { SessionState } from "@graffiti/lib/types/session-user";
import { canExecuteTeamAction } from "@graffiti/lib/utils/teams";
import { HTTPException } from "hono/http-exception";

import { requireSession } from "./require-session";

type AccessContext = Parameters<typeof requireSession>[0];

type TeamWithRole = Pick<TGetTeamByUrlResponse, "currentTeamRole">;

export type TeamSettingsAccess<T extends TeamWithRole> =
  | {
      isAllowed: true;
      team: T;
    }
  | {
      isAllowed: false;
    };

/**
 * Whether the user may open this team's settings: they must belong to the team and hold a role that
 * can manage it. An unknown team and a member without the role are indistinguishable on purpose.
 */
export const resolveTeamSettingsAccess = async <T extends TeamWithRole>({
  userId,
  teamUrl,
  findTeam,
}: {
  userId: number;
  teamUrl: string;
  findTeam: (options: { userId: number; teamUrl: string }) => Promise<T>;
}): Promise<TeamSettingsAccess<T>> => {
  const team = await findTeam({
    userId,
    teamUrl,
  }).catch(() => null);

  if (!team || !canExecuteTeamAction("MANAGE_TEAM", team.currentTeamRole)) {
    return { isAllowed: false };
  }

  return {
    isAllowed: true,
    team,
  };
};

/**
 * For every loader and action under `t/[teamUrl]/settings`: the signed-in session and the team, or a
 * redirect to the team's home (what the React Router settings layout did).
 */
export const requireTeamSettingsAccess = async (
  c: AccessContext,
): Promise<{ session: SessionState; team: TGetTeamByUrlResponse }> => {
  const session = requireSession(c);

  const teamUrl = c.req.param("teamUrl");

  if (!teamUrl) {
    throw new HTTPException(302, { res: c.redirect("/") });
  }

  const access = await resolveTeamSettingsAccess({
    userId: session.user.id,
    teamUrl,
    findTeam: getTeamByUrl,
  });

  if (!access.isAllowed) {
    throw new HTTPException(302, { res: c.redirect(`/t/${teamUrl}`) });
  }

  return {
    session,
    team: access.team,
  };
};
