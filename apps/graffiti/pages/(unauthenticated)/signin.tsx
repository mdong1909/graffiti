import { Notice } from "@graffiti/ui/primitives/notice";
import { Box, Divider, Text, Title } from "@mantine/core";

import { SIGN_IN_ERROR_MESSAGES } from "~/client/auth/auth-errors";
import { SignInForm } from "~/client/auth/signin";

import type { Props } from "./signin.server";

import classes from "~/client/auth/auth-page.module.css";

export default function SignIn({
  isGoogleSSOEnabled,
  isMicrosoftSSOEnabled,
  isOIDCSSOEnabled,
  oidcProviderLabel,
  returnTo,
  errorCode,
}: Props) {
  const signInError = errorCode
    ? (SIGN_IN_ERROR_MESSAGES[errorCode] ?? "We were unable to sign you in. Please try again.")
    : undefined;

  return (
    <Box w="100%" maw="32rem">
      <div className={classes.card}>
        {signInError && (
          <Box mb="md">
            <Notice tone="danger">{signInError}</Notice>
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
      </div>
    </Box>
  );
}
