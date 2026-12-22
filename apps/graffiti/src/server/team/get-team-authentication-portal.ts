import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { db } from "../../../db/client";
import { buildTeamAccessCondition } from "./team-access";

type GetTeamAuthenticationPortalOptions = {
  userId: number;
  teamId: number;
};

/**
 * The team's SSO portal settings, for its managers. The client secret is never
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
