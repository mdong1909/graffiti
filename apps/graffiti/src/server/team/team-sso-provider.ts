import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { teamSsoProviderId } from "@graffiti/shared/utils/team-authentication-portal.ts";
import { sql } from "drizzle-orm";
import { z } from "zod";

import type { db } from "../../../db/client";

const httpsUrl = z
  .string()
  .url()
  .refine((value) => new URL(value).protocol === "https:", { message: "Must be an https URL" });

const ZOidcDiscoveryDocumentSchema = z.object({
  issuer: httpsUrl,
  authorization_endpoint: httpsUrl,
  token_endpoint: httpsUrl,
  jwks_uri: httpsUrl,
  userinfo_endpoint: httpsUrl.optional(),
});

type OidcDiscoveryDocument = z.infer<typeof ZOidcDiscoveryDocumentSchema>;

type FetchDiscovery = (url: string) => Promise<Response>;

type TeamOidcClient = {
  wellKnownUrl: string;
  clientId: string;
  clientSecret: string;
};

/**
 * Reads the identity provider's OpenID configuration once, when the portal is saved. The stored
 * endpoints mean sign-in never runs discovery, which the plugin only allows for trusted origins.
 */
export const fetchOidcDiscoveryDocument = async (
  wellKnownUrl: string,
  fetchDiscovery: FetchDiscovery,
) => {
  const parsedUrl = httpsUrl.safeParse(wellKnownUrl);

  if (!parsedUrl.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "The well-known URL must be an https URL",
    });
  }

  const response = await fetchDiscovery(parsedUrl.data).catch(() => null);

  if (!response?.ok) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Could not read the OpenID configuration at the well-known URL",
    });
  }

  const json: unknown = await response.json().catch(() => null);

  return parseOidcDiscoveryDocument(json);
};

export const parseOidcDiscoveryDocument = (json: unknown) => {
  const result = ZOidcDiscoveryDocumentSchema.safeParse(json);

  if (!result.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message:
        "The OpenID configuration at the well-known URL is missing an https issuer or endpoint",
    });
  }

  return result.data;
};

export const buildTeamOidcConfig = (discovery: OidcDiscoveryDocument, client: TeamOidcClient) => ({
  issuer: discovery.issuer,
  clientId: client.clientId,
  clientSecret: client.clientSecret,
  discoveryEndpoint: client.wellKnownUrl,
  authorizationEndpoint: discovery.authorization_endpoint,
  tokenEndpoint: discovery.token_endpoint,
  jwksEndpoint: discovery.jwks_uri,
  userInfoEndpoint: discovery.userinfo_endpoint,
  tokenEndpointAuthentication: "client_secret_basic",
  pkce: true,
  scopes: ["openid", "email", "profile"],
});

type DatabaseExecutor = Pick<typeof db, "execute">;

type UpsertTeamSsoProviderOptions = {
  tx: DatabaseExecutor;
  teamId: number;
  userId: number;
  oidcConfig: ReturnType<typeof buildTeamOidcConfig>;
};

export const upsertTeamSsoProvider = async ({
  tx,
  teamId,
  userId,
  oidcConfig,
}: UpsertTeamSsoProviderOptions) => {
  const providerId = teamSsoProviderId(teamId);

  // `domain` routes an email-based sign-in to a provider. The team's page signs in by provider
  // id, so the domain is one no address can have.
  const domain = `${providerId}.invalid`;

  await tx.execute(sql`
    INSERT INTO "ssoProvider" ("issuer", "oidcConfig", "userId", "providerId", "domain")
    VALUES (${oidcConfig.issuer}, ${JSON.stringify(oidcConfig)}, ${userId}, ${providerId}, ${domain})
    ON CONFLICT ("providerId") DO UPDATE SET
      "issuer" = EXCLUDED."issuer",
      "oidcConfig" = EXCLUDED."oidcConfig",
      "domain" = EXCLUDED."domain"
  `);
};

/**
 * Removes the team's provider and returns its id when there was one, so the caller can drop the
 * accounts linked through it.
 */
export const deleteTeamSsoProvider = async (tx: DatabaseExecutor, teamId: number) => {
  const { rows } = await tx.execute<{ providerId: string }>(
    sql`DELETE FROM "ssoProvider" WHERE "providerId" = ${teamSsoProviderId(teamId)} RETURNING "providerId"`,
  );

  return rows.map((row) => row.providerId);
};
