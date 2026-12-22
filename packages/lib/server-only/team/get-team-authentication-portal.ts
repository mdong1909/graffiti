import { db } from "@graffiti/db";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { buildTeamAccessCondition } from "./team-access";

type GetTeamAuthenticationPortalOptions = {
  userId: number;
  teamId: number;
};

/**
 * The team's SSO portal settings, for its managers when its claim allows a portal. The client secret is never
 * returned, only whether one is stored.
 */
export const getTeamAuthenticationPortal = async ({
  userId,
  teamId,
}: GetTeamAuthenticationPortalOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    with: {
      teamClaim: true,
      teamAuthenticationPortal: {
        columns: {
          defaultTeamRole: true,
          enabled: true,
          clientId: true,
          wellKnownUrl: true,
          autoProvisionUsers: true,
          allowedDomains: true,
          allowPersonalTeams: true,
          clientSecret: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  if (!team.teamClaim.flags.authenticationPortal) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Authentication portal not found",
    });
  }

  const portal = team.teamAuthenticationPortal;

  return {
    defaultTeamRole: portal.defaultTeamRole,
    enabled: portal.enabled,
    clientId: portal.clientId,
    wellKnownUrl: portal.wellKnownUrl,
    autoProvisionUsers: portal.autoProvisionUsers,
    allowedDomains: portal.allowedDomains,
    allowPersonalTeams: portal.allowPersonalTeams,
    clientSecretProvided: Boolean(portal.clientSecret),
  };
};
