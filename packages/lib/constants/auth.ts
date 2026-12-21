import MailChecker from 'mailchecker';

import { getConfig } from '../utils/config';
import { getAppUrl } from './app';

/**
 * Better Auth's reset link carries the `callbackURL` the requester gave. An admin who creates an
 * account asks for the link with this marker, so the person gets the welcome email instead of the
 * "forgot your password" one.
 */
export const ADMIN_CREATED_ACCOUNT_REDIRECT = '/reset-password?welcome=1';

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

/**
 * Opt-out flag for the automatic OIDC redirect.
 *
 * When OIDC is the only enabled signin transport we redirect to the provider
 * automatically. Set `DISABLE_OIDC_AUTO_REDIRECT` to keep rendering the signin page instead.
 */
export const isOidcAutoRedirectDisabled = () => getConfig().DISABLE_OIDC_AUTO_REDIRECT === true;

export const USER_SECURITY_AUDIT_LOG_MAP: Record<string, string> = {
  ACCOUNT_SSO_LINK: 'Linked account to SSO',
  ACCOUNT_SSO_UNLINK: 'Unlinked account from SSO',
  ORGANISATION_SSO_LINK: 'Linked account to organisation',
  ORGANISATION_SSO_UNLINK: 'Unlinked account from organisation',
  ACCOUNT_PROFILE_UPDATE: 'Profile updated',
  AUTH_2FA_DISABLE: '2FA Disabled',
  AUTH_2FA_ENABLE: '2FA Enabled',
  PASSKEY_CREATED: 'Passkey created',
  PASSKEY_DELETED: 'Passkey deleted',
  PASSKEY_UPDATED: 'Passkey updated',
  PASSWORD_RESET: 'Password reset',
  PASSWORD_UPDATE: 'Password updated',
  SESSION_REVOKED: 'Session revoked',
  SIGN_OUT: 'Signed Out',
  SIGN_IN: 'Signed In',
  SIGN_IN_FAIL: 'Sign in attempt failed',
  SIGN_IN_PASSKEY_FAIL: 'Passkey sign in failed',
  SIGN_IN_2FA_FAIL: 'Sign in 2FA attempt failed',
};

/**
 * The duration to wait for a passkey to be verified in MS.
 */
export const PASSKEY_TIMEOUT = 60_000;

// Keyed off the scheme only: browsers reject `Secure`/`Partitioned`/`__Host-`
// over plain http (Safari even on localhost), including local https dev.
export const shouldUseSecureCookies = () => String(getAppUrl()).startsWith('https://');

// `__Host-` requires `Secure`, `Path=/` and no `Domain`, so a subdomain cannot set it.
export const formatHostCookieName = (name: string) => (shouldUseSecureCookies() ? `__Host-${name}` : name);

/**
 * Check if the given email belongs to a known disposable / throwaway provider
 * (e.g. mailinator, yopmail, 10minutemail, ...).
 *
 * Backed by the `mailchecker` package which bundles a static list of 55k+
 * disposable domains. The check is offline and synchronous.
 *
 * Matching also covers subdomains (e.g. `foo.mailinator.com` resolves to
 * `mailinator.com`).
 *
 * An optional `additionalBlockedDomains` list can be supplied to layer
 * admin-configured custom domains on top of the bundled list. These are
 * matched with the same subdomain-walking behaviour and are expected to be
 * pre-normalised (trimmed + lowercased) by the caller.
 *
 * Returns `true` when the email is disposable and should be rejected.
 * Email format validation is intentionally NOT performed here — that is
 * handled by Zod upstream.
 */
export const isDisposableEmail = (email: string, additionalBlockedDomains: Array<string> = []): boolean => {
  const domain = email.toLowerCase().split('@').pop();

  if (!domain) {
    return false;
  }

  const blacklist = MailChecker.blacklist();
  const blocklist = new Set(additionalBlockedDomains);

  let currentDomain: string | undefined = domain;

  while (currentDomain) {
    if (blacklist.has(currentDomain) || blocklist.has(currentDomain)) {
      return true;
    }

    const nextDot = currentDomain.indexOf('.');

    if (nextDot === -1) {
      break;
    }

    currentDomain = currentDomain.slice(nextDot + 1);
  }

  return false;
};

/**
 * Check if signup is enabled for the given provider.
 * The master switch takes precedence over the per-provider flags.
 */
export const isSignupEnabledForProvider = (provider: 'email' | 'google' | 'microsoft' | 'oidc'): boolean => {
  if (getConfig().DISABLE_SIGNUP === true) {
    return false;
  }

  const flagMap = {
    email: 'DISABLE_EMAIL_PASSWORD_SIGNUP',
    google: 'DISABLE_GOOGLE_SIGNUP',
    microsoft: 'DISABLE_MICROSOFT_SIGNUP',
    oidc: 'DISABLE_OIDC_SIGNUP',
  } as const;

  return getConfig()[flagMap[provider]] !== true;
};

const isSigninDisabledGlobally = (): boolean => {
  return getConfig().DISABLE_SIGNIN === true;
};

/**
 * Check if signin is enabled for the given provider.
 * The master switch takes precedence over the per-provider flags.
 */
export const isSigninEnabledForProvider = (provider: 'email' | 'google' | 'microsoft' | 'oidc'): boolean => {
  if (isSigninDisabledGlobally()) {
    return false;
  }

  const flagMap = {
    email: 'DISABLE_EMAIL_PASSWORD_SIGNIN',
    google: 'DISABLE_GOOGLE_SIGNIN',
    microsoft: 'DISABLE_MICROSOFT_SIGNIN',
    oidc: 'DISABLE_OIDC_SIGNIN',
  } as const;

  return getConfig()[flagMap[provider]] !== true;
};
