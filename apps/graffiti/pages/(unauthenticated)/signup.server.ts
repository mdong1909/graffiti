import {
  isGoogleSsoEnabled,
  isMicrosoftSsoEnabled,
  isOidcSsoEnabled,
  isSignupEnabledForProvider,
} from '@graffiti/lib/constants/auth';
import { isValidReturnTo, normalizeReturnTo } from '@graffiti/lib/utils/is-valid-return-to';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Sign Up' }));

export const loader = defineHandler((c) => {
  const isEmailPasswordSignupEnabled = isSignupEnabledForProvider('email');
  const isGoogleSignupEnabled = isGoogleSsoEnabled() && isSignupEnabledForProvider('google');
  const isMicrosoftSignupEnabled = isMicrosoftSsoEnabled() && isSignupEnabledForProvider('microsoft');
  const isOidcSignupEnabled = isOidcSsoEnabled() && isSignupEnabledForProvider('oidc');

  const isAnySignupEnabled =
    isEmailPasswordSignupEnabled || isGoogleSignupEnabled || isMicrosoftSignupEnabled || isOidcSignupEnabled;

  if (!isAnySignupEnabled) {
    return c.redirect('/signin');
  }

  const rawReturnTo = c.req.query('returnTo');

  return {
    isEmailPasswordSignupEnabled,
    isGoogleSignupEnabled,
    isMicrosoftSignupEnabled,
    isOidcSignupEnabled,
    returnTo: isValidReturnTo(rawReturnTo) ? normalizeReturnTo(rawReturnTo) : undefined,
  };
});
