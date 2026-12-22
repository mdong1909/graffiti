import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Anchor, Box, Divider, Text, Title } from '@mantine/core';
import { Link } from '@void/react';

import { SignInForm } from '~/components/forms/signin';
import { SIGNUP_ERROR_MESSAGES } from '~/components/forms/signup';
import classes from '~/components/pages/unauthenticated/auth-page.module.css';

import type { Props } from './signin.server';

export default function SignIn({
  isGoogleSSOEnabled,
  isMicrosoftSSOEnabled,
  isOIDCSSOEnabled,
  oidcProviderLabel,
  returnTo,
  errorCode,
}: Props) {
  const signupError = errorCode ? SIGNUP_ERROR_MESSAGES[errorCode] : undefined;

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
          isGoogleSSOEnabled={isGoogleSSOEnabled}
          isMicrosoftSSOEnabled={isMicrosoftSSOEnabled}
          isOIDCSSOEnabled={isOIDCSSOEnabled}
          oidcProviderLabel={oidcProviderLabel}
          returnTo={returnTo}
        />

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
      </div>
    </Box>
  );
}
