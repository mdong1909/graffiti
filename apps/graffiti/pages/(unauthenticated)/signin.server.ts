import {
  isGoogleSsoEnabled,
  isMicrosoftSsoEnabled,
  isOidcAutoRedirectDisabled,
  isOidcSsoEnabled,
  isSigninEnabledForProvider,
  isSignupEnabledForProvider,
  getOidcProviderLabel,
} from '@graffiti/lib/constants/auth';
import { isValidReturnTo, normalizeReturnTo } from '@graffiti/lib/utils/is-valid-return-to';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';
import { toHref } from '~/client/href';

import { getOptionalSessionState } from '../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Sign In' }));

export const loader = defineHandler((c) => {
  const rawReturnTo = c.req.query('returnTo');

  const returnTo = isValidReturnTo(rawReturnTo) ? normalizeReturnTo(rawReturnTo) : undefined;

  if (getOptionalSessionState()) {
    return c.redirect(toHref(returnTo || '/'));
  }

  const isEmailPasswordSigninEnabled = isSigninEnabledForProvider('email');
  const isGoogleSSOEnabled = isGoogleSsoEnabled() && isSigninEnabledForProvider('google');
  const isMicrosoftSSOEnabled = isMicrosoftSsoEnabled() && isSigninEnabledForProvider('microsoft');
  const isOIDCSSOEnabled = isOidcSsoEnabled() && isSigninEnabledForProvider('oidc');

  // OIDC redirects on its own when it is the only enabled sign-in transport, unless env turns that off.
  const isOIDCOnlyTransport =
    isOIDCSSOEnabled && !isEmailPasswordSigninEnabled && !isGoogleSSOEnabled && !isMicrosoftSSOEnabled;

  const isSignupEnabled =
    isSignupEnabledForProvider('email') ||
    (isGoogleSsoEnabled() && isSignupEnabledForProvider('google')) ||
    (isMicrosoftSsoEnabled() && isSignupEnabledForProvider('microsoft')) ||
    (isOidcSsoEnabled() && isSignupEnabledForProvider('oidc'));

  return {
    isEmailPasswordSigninEnabled,
    isGoogleSSOEnabled,
    isMicrosoftSSOEnabled,
    isOIDCSSOEnabled,
    isSignupEnabled,
    oidcProviderLabel: getOidcProviderLabel(),
    returnTo,
    shouldAutoRedirectToOIDC: isOIDCOnlyTransport && !isOidcAutoRedirectDisabled(),
    errorCode: c.req.query('error')?.toUpperCase(),
  };
});
