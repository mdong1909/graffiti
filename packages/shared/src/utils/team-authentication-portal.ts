import { getAppUrl } from "../constants/app.ts";

/**
 * Better Auth's SSO plugin signs in through an `ssoProvider` row. One provider per team, under this fixed id,
 * keeps linked accounts attached when the portal is edited or switched off and on again.
 */
export const teamSsoProviderId = (teamId: number) => `team-${teamId}`;

/**
 * The team a provider id from `teamSsoProviderId` belongs to, or `null` for any other provider.
 */
export const getTeamIdFromSsoProviderId = (providerId: string) => {
  const match = /^team-(\d+)$/.exec(providerId);

  return match ? Number(match[1]) : null;
};

export const formatTeamLoginUrl = (teamUrl: string) => {
  return `${getAppUrl()}/t/${teamUrl}/signin`;
};

/**
 * The redirect URL to register with the identity provider.
 */
export const formatTeamCallbackUrl = (teamId: number) => {
  return `${getAppUrl()}/api/auth/sso/callback/${teamSsoProviderId(teamId)}`;
};
