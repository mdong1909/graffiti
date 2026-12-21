import type { db } from '@graffiti/db';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { AppError, AppErrorCode } from '../../errors/app-error';

const httpsUrl = z
  .string()
  .url()
  .refine((value) => new URL(value).protocol === 'https:', { message: 'Must be an https URL' });

const ZOidcDiscoveryDocumentSchema = z.object({
  issuer: httpsUrl,
  authorization_endpoint: httpsUrl,
  token_endpoint: httpsUrl,
  jwks_uri: httpsUrl,
  userinfo_endpoint: httpsUrl.optional(),
});

type OidcDiscoveryDocument = z.infer<typeof ZOidcDiscoveryDocumentSchema>;

type FetchDiscovery = (url: string) => Promise<Response>;

type OrganisationOidcClient = {
  wellKnownUrl: string;
  clientId: string;
  clientSecret: string;
};

/**
 * Better Auth's SSO plugin signs in through an `ssoProvider` row, so saving the organisation's portal
 * writes that row. One provider per organisation, under a fixed id, keeps linked accounts attached
 * when the portal is edited or switched off and on again.
 */
const organisationSsoProviderId = (organisationId: string) => `organisation-${organisationId}`;

/**
 * Reads the identity provider's OpenID configuration once, when the portal is saved. The stored
 * endpoints mean sign-in never runs discovery, which the plugin only allows for trusted origins.
 */
export const fetchOidcDiscoveryDocument = async (wellKnownUrl: string, fetchDiscovery: FetchDiscovery) => {
  const parsedUrl = httpsUrl.safeParse(wellKnownUrl);

  if (!parsedUrl.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'The well-known URL must be an https URL',
    });
  }

  const response = await fetchDiscovery(parsedUrl.data).catch(() => null);

  if (!response?.ok) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'Could not read the OpenID configuration at the well-known URL',
    });
  }

  const json: unknown = await response.json().catch(() => null);

  return parseOidcDiscoveryDocument(json);
};

export const parseOidcDiscoveryDocument = (json: unknown) => {
  const result = ZOidcDiscoveryDocumentSchema.safeParse(json);

  if (!result.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'The OpenID configuration at the well-known URL is missing an https issuer or endpoint',
    });
  }

  return result.data;
};

export const buildOrganisationOidcConfig = (discovery: OidcDiscoveryDocument, client: OrganisationOidcClient) => ({
  issuer: discovery.issuer,
  clientId: client.clientId,
  clientSecret: client.clientSecret,
  discoveryEndpoint: client.wellKnownUrl,
  authorizationEndpoint: discovery.authorization_endpoint,
  tokenEndpoint: discovery.token_endpoint,
  jwksEndpoint: discovery.jwks_uri,
  userInfoEndpoint: discovery.userinfo_endpoint,
  tokenEndpointAuthentication: 'client_secret_basic',
  pkce: true,
  scopes: ['openid', 'email', 'profile'],
});

type DatabaseExecutor = Pick<typeof db, 'execute'>;

type UpsertOrganisationSsoProviderOptions = {
  tx: DatabaseExecutor;
  organisationId: string;
  userId: number;
  oidcConfig: ReturnType<typeof buildOrganisationOidcConfig>;
};

export const upsertOrganisationSsoProvider = async ({
  tx,
  organisationId,
  userId,
  oidcConfig,
}: UpsertOrganisationSsoProviderOptions) => {
  const providerId = organisationSsoProviderId(organisationId);

  // `domain` routes an email-based sign-in to a provider. The organisation's page signs in by
  // provider id, so the domain is one no address can have.
  const domain = `${providerId}.invalid`;

  await tx.execute(sql`
    INSERT INTO "ssoProvider" ("issuer", "oidcConfig", "userId", "providerId", "organizationId", "domain")
    VALUES (${oidcConfig.issuer}, ${JSON.stringify(oidcConfig)}, ${userId}, ${providerId}, ${organisationId}, ${domain})
    ON CONFLICT ("providerId") DO UPDATE SET
      "issuer" = EXCLUDED."issuer",
      "oidcConfig" = EXCLUDED."oidcConfig",
      "organizationId" = EXCLUDED."organizationId",
      "domain" = EXCLUDED."domain"
  `);
};

export const deleteOrganisationSsoProvider = async (tx: DatabaseExecutor, organisationId: string) => {
  await tx.execute(sql`DELETE FROM "ssoProvider" WHERE "organizationId" = ${organisationId}`);
};
