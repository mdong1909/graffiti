import { getConfig } from "../utils/config.ts";
import { getAppUrl } from "./app.ts";

export const isGoogleSsoEnabled = () => {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = getConfig();

  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
};

export const isMicrosoftSsoEnabled = () => {
  const { MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET } = getConfig();

  return Boolean(MICROSOFT_CLIENT_ID && MICROSOFT_CLIENT_SECRET);
};

export const isOidcSsoEnabled = () => {
  const { OIDC_WELL_KNOWN, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } = getConfig();

  return Boolean(OIDC_WELL_KNOWN && OIDC_CLIENT_ID && OIDC_CLIENT_SECRET);
};

export const getOidcProviderLabel = () => getConfig().OIDC_PROVIDER_LABEL;

export const USER_SECURITY_AUDIT_LOG_MAP: Record<string, string> = {
  ACCOUNT_SSO_LINK: "Linked account to SSO",
  ACCOUNT_SSO_UNLINK: "Unlinked account from SSO",
  ACCOUNT_PROFILE_UPDATE: "Profile updated",
  AUTH_2FA_DISABLE: "2FA Disabled",
  AUTH_2FA_ENABLE: "2FA Enabled",
  PASSKEY_CREATED: "Passkey created",
  PASSKEY_DELETED: "Passkey deleted",
  PASSKEY_UPDATED: "Passkey updated",
  PASSWORD_RESET: "Password reset",
  PASSWORD_UPDATE: "Password updated",
  SESSION_REVOKED: "Session revoked",
  SIGN_OUT: "Signed Out",
  SIGN_IN: "Signed In",
  SIGN_IN_FAIL: "Sign in attempt failed",
  SIGN_IN_PASSKEY_FAIL: "Passkey sign in failed",
  SIGN_IN_2FA_FAIL: "Sign in 2FA attempt failed",
};

/**
 * The duration to wait for a passkey to be verified in MS.
 */
export const PASSKEY_TIMEOUT = 60_000;

// Keyed off the scheme only: browsers reject `Secure`/`Partitioned`/`__Host-`
// over plain http (Safari even on localhost), including local https dev.
export const shouldUseSecureCookies = () => String(getAppUrl()).startsWith("https://");

// `__Host-` requires `Secure`, `Path=/` and no `Domain`, so a subdomain cannot set it.
export const formatHostCookieName = (name: string) =>
  shouldUseSecureCookies() ? `__Host-${name}` : name;
