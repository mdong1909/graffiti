import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Box, Divider, Flex, Group, Text, Title } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useState } from "react";

import { authClient } from "~/client/auth-client";

import type { Props } from "./signin.server";

import classes from "~/components/pages/unauthenticated/auth-page.module.css";

export default function TeamSignIn({
  teamName,
  teamUrl,
  providerId,
  isVerificationRequired,
}: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmationChecked, setIsConfirmationChecked] = useState(false);
  const [signInError, setSignInError] = useState<SignInError | null>(null);

  const onSignInWithSsoClick = async () => {
    setSignInError(null);

    if (!providerId) {
      setSignInError({
        title: "Single sign-on is not set up",
        description: "This team has not finished configuring its authentication portal.",
      });

      return;
    }

    setIsSubmitting(true);

    const { error } = await authClient.signIn.sso({
      providerId,
      callbackURL: `/t/${teamUrl}`,
      errorCallbackURL: `/t/${teamUrl}/signin`,
    });

    if (error) {
      setSignInError({
        title: "An unknown error occurred",
        description:
          "We encountered an unknown error while attempting to sign you In. Please try again later.",
      });
    }

    setIsSubmitting(false);
  };

  if (isVerificationRequired) {
    return (
      <Flex align="flex-start" w="100%" maw="32rem">
        <div className={classes.sideIcon}>
          <EnvelopeSimpleIcon
            size={24}
            weight="duotone"
            className={cn(classes.bigIcon, classes.accentIcon)}
          />
        </div>

        <Box>
          <Title order={2} className={classes.heading}>
            Confirmation email sent
          </Title>

          <Text c="dimmed" mt="md">
            To gain access to your account, please confirm your email address by clicking on the
            confirmation link from your inbox.
          </Text>

          <Box mt="md">
            <Button asChild>
              <Link href={`/t/${teamUrl}/signin`}>Return</Link>
            </Button>
          </Box>
        </Box>
      </Flex>
    );
  }

  return (
    <Box w="100%" maw="32rem">
      <div className={classes.card}>
        <Title order={1} size="h2">
          Welcome to {teamName}
        </Title>

        <Text c="dimmed" size="sm" mt="xs">
          Sign in to your account
        </Text>

        <Divider className={classes.cardDivider} />

        {signInError && (
          <Box mb="md">
            <Notice tone="danger" title={signInError.title}>
              {signInError.description}
            </Notice>
          </Box>
        )}

        <Group gap="md" wrap="nowrap" mb="md">
          <Checkbox
            id={`flag-3rd-party-service`}
            checked={isConfirmationChecked}
            onCheckedChange={(checked) =>
              setIsConfirmationChecked(checked === "indeterminate" ? false : checked)
            }
          />

          <Text component="label" c="dimmed" size="sm" htmlFor={`flag-3rd-party-service`}>
            I understand that I am providing my credentials to a 3rd party service configured by
            this team
          </Text>
        </Group>

        <Button
          type="button"
          size="lg"
          variant="outline"
          className={classes.fullWidth}
          loading={isSubmitting}
          disabled={!isConfirmationChecked}
          onClick={onSignInWithSsoClick}
        >
          Sign In
        </Button>

        <Divider label="OR" labelPosition="center" my="sm" />

        <Text c="dimmed" size="xs" ta="center">
          <Link href="/signin">Return to Graffiti sign in page here</Link>
        </Text>
      </div>
    </Box>
  );
}

type SignInError = {
  title: string;
  description: string;
};
