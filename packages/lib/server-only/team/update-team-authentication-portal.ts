import { db } from "@graffiti/db";
import { teamAuthenticationPortals } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { getEncryptionKey } from "../../constants/crypto";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TUpdateTeamAuthenticationPortalRequest } from "../../types/team/update-team-authentication-portal.types";
import { symmetricDecrypt, symmetricEncrypt } from "../../universal/crypto";
import { buildTeamAccessCondition } from "./team-access";
import {
  buildTeamOidcConfig,
  deleteTeamSsoProvider,
  fetchOidcDiscoveryDocument,
  upsertTeamSsoProvider,
} from "./team-sso-provider";

type UpdateTeamAuthenticationPortalOptions = {
  userId: number;
  teamId: number;
  data: TUpdateTeamAuthenticationPortalRequest["data"];
};

/**
 * Saves the team's SSO portal, for its managers when its claim allows one, and registers or removes its OIDC provider.
 */
export const updateTeamAuthenticationPortal = async ({
  userId,
  teamId,
  data,
}: UpdateTeamAuthenticationPortalOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    with: {
      teamAuthenticationPortal: true,
      teamClaim: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  if (!team.teamClaim.flags.authenticationPortal) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Authentication portal is not allowed for this team",
    });
  }

  const {
    defaultTeamRole,
    enabled,
    clientId,
    clientSecret,
    wellKnownUrl,
    autoProvisionUsers,
    allowedDomains,
    allowPersonalTeams,
  } = data;

  if (
    enabled &&
    (!wellKnownUrl || !clientId || (!clientSecret && !team.teamAuthenticationPortal.clientSecret))
  ) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message:
        "Client ID, client secret, and well known URL are required when authentication portal is enabled",
    });
  }

  // An empty string removes the stored secret; leaving it out keeps the stored one.
  const encryptedClientSecret = clientSecret
    ? symmetricEncrypt({
        key: requireEncryptionKey(),
        data: clientSecret,
      })
    : clientSecret;

  const oidcConfig = enabled
    ? buildTeamOidcConfig(await fetchOidcDiscoveryDocument(wellKnownUrl, fetch), {
        wellKnownUrl,
        clientId,
        clientSecret:
          clientSecret ||
          new TextDecoder().decode(
            symmetricDecrypt({
              key: requireEncryptionKey(),
              data: team.teamAuthenticationPortal.clientSecret,
            }),
          ),
      })
    : null;

  await db.transaction(async (tx) => {
    await tx
      .update(teamAuthenticationPortals)
      .set({
        defaultTeamRole,
        enabled,
        clientId,
        clientSecret: encryptedClientSecret,
        wellKnownUrl,
        autoProvisionUsers,
        allowedDomains,
        allowPersonalTeams,
      })
      .where(eq(teamAuthenticationPortals.id, team.teamAuthenticationPortal.id));

    if (oidcConfig) {
      await upsertTeamSsoProvider({
        tx,
        teamId: team.id,
        userId,
        oidcConfig,
      });

      return;
    }

    await deleteTeamSsoProvider(tx, team.id);
  });
};

const requireEncryptionKey = () => {
  const encryptionKey = getEncryptionKey();

  if (!encryptionKey) {
    throw new Error("Missing ENCRYPTION_KEY");
  }

  return encryptionKey;
};
