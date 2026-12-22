import { getEncryptionKey } from "@graffiti/server/crypto/constants.ts";
import { symmetricDecrypt, symmetricEncrypt } from "@graffiti/server/crypto/symmetric.ts";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TUpdateTeamAuthenticationPortalRequest } from "@graffiti/shared/types/team/update-team-authentication-portal.types.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamAuthenticationPortals } from "../../../db/schema/index";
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
 * Saves the team's SSO portal, for its managers and registers or removes its OIDC provider.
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
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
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
