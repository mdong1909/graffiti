import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Spinner } from '@graffiti/ui/primitives/spinner';
import { Anchor, Box, Divider, Stack, Text, Title } from '@mantine/core';
import { Link } from '@void/react';
import { useEffect } from 'react';

import { authClient } from '~/client/auth-client';
import { SignInForm } from '~/components/forms/signin';
import { SIGNUP_ERROR_MESSAGES } from '~/components/forms/signup';
import classes from '~/components/pages/unauthenticated/auth-page.module.css';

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
      <Stack align="center" justify="center" gap="md" py="3rem" w="100%" maw="32rem">
        <Spinner size="lg" />
        <Text c="dimmed" size="sm">
          Redirecting to {oidcProviderLabel || 'OIDC'}...
        </Text>
      </Stack>
    );
  }

  return (
    <Box w="100%" maw="32rem">
      <div className={classes.card}>
        {signupError && (
          <Box mb="md">
            <Alert variant="destructive">
              <AlertDescription>{signupError}</AlertDescription>
            </Alert>
          </Box>
        )}

        <Title order={1} size="h2">
          Sign in to your account
        </Title>

        <Text c="dimmed" size="sm" mt="xs">
          Welcome back, we are lucky to have you.
        </Text>
        <Divider className={classes.cardDivider} />

        <SignInForm
          isEmailPasswordSigninEnabled={isEmailPasswordSigninEnabled}
          isGoogleSSOEnabled={isGoogleSSOEnabled}
          isMicrosoftSSOEnabled={isMicrosoftSSOEnabled}
          isOIDCSSOEnabled={isOIDCSSOEnabled}
          oidcProviderLabel={oidcProviderLabel}
          returnTo={returnTo}
        />

        {isSignupEnabled && (
          <Text c="dimmed" size="sm" ta="center" mt="lg">
            Don't have an account?{' '}
            <Anchor
              c="accent"
              renderRoot={(props) => (
                <Link href={returnTo ? `/signup?returnTo=${encodeURIComponent(returnTo)}` : '/signup'} {...props} />
              )}
            >
              Sign up
            </Anchor>
          </Text>
        )}
      </div>
    </Box>
  );
}
