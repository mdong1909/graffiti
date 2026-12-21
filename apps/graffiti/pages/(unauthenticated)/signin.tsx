import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Link } from '@void/react';
import { Loader2Icon } from 'lucide-react';
import { useEffect } from 'react';

import { authClient } from '~/client/auth-client';
import { SignInForm } from '~/components/forms/signin';
import { SIGNUP_ERROR_MESSAGES } from '~/components/forms/signup';

import type { Props } from './signin.server';

export default function SignIn({
  isEmailPasswordSigninEnabled,
  isGoogleSSOEnabled,
  isMicrosoftSSOEnabled,
  isOIDCSSOEnabled,
  isSignupEnabled,
  oidcProviderLabel,
  returnTo,
  shouldAutoRedirectToOIDC,
  errorCode,
}: Props) {
  const signupError = errorCode ? SIGNUP_ERROR_MESSAGES[errorCode] : undefined;

  useEffect(() => {
    if (!shouldAutoRedirectToOIDC) {
      return;
    }

    void authClient.signIn.social({
      provider: 'oidc',
      callbackURL: returnTo ?? '/',
      errorCallbackURL: '/signin?error=oidc_failed',
    });
  }, [shouldAutoRedirectToOIDC, returnTo]);

  if (shouldAutoRedirectToOIDC) {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="flex flex-col items-center justify-center gap-y-4 py-12">
          <Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-muted-foreground text-sm">Redirecting to {oidcProviderLabel || 'OIDC'}...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="z-10 rounded-xl border border-border bg-neutral-100 p-6 dark:bg-background">
        {signupError && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{signupError}</AlertDescription>
          </Alert>
        )}

        <h1 className="font-semibold text-2xl">Sign in to your account</h1>

        <p className="mt-2 text-muted-foreground text-sm">Welcome back, we are lucky to have you.</p>
        <hr className="-mx-6 my-4" />

        <SignInForm
          isEmailPasswordSigninEnabled={isEmailPasswordSigninEnabled}
          isGoogleSSOEnabled={isGoogleSSOEnabled}
          isMicrosoftSSOEnabled={isMicrosoftSSOEnabled}
          isOIDCSSOEnabled={isOIDCSSOEnabled}
          oidcProviderLabel={oidcProviderLabel}
          returnTo={returnTo}
        />

        {isSignupEnabled && (
          <p className="mt-6 text-center text-muted-foreground text-sm">
            Don't have an account?{' '}
            <Link
              href={returnTo ? `/signup?returnTo=${encodeURIComponent(returnTo)}` : '/signup'}
              className="text-documenso-700 duration-200 hover:opacity-70"
            >
              Sign up
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
