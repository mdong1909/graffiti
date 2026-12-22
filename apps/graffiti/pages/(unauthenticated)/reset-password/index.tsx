import { Button } from '@graffiti/ui/primitives/button';
import { Anchor, Box, Stack, Text, Title } from '@mantine/core';
import { Link } from '@void/react';

import { ResetPasswordForm } from '~/components/forms/reset-password';

import type { Props } from './index.server';

export default function ResetPasswordPage({ token }: Props) {
  if (!token) {
    return (
      <Stack gap="md" w="100%" maw="32rem">
        <Stack gap="xs">
          <Title order={1}>Unable to reset password</Title>

          <Text c="dimmed" size="sm">
            The token you have used to reset your password is either expired or it never existed. If you have still
            forgotten your password, please request a new reset link.
          </Text>
        </Stack>

        <Box>
          <Button asChild>
            <Link href="/signin">Return to sign in</Link>
          </Button>
        </Box>
      </Stack>
    );
  }

  return (
    <Stack gap="md" w="100%" maw="32rem">
      <Stack gap="xs">
        <Title order={1}>Reset Password</Title>

        <Text c="dimmed" size="sm">
          Please choose your new password
        </Text>
      </Stack>

      <ResetPasswordForm token={token} />

      <Text c="dimmed" size="sm" ta="center" mt="xs">
        Don't have an account?{' '}
        <Anchor c="accent" renderRoot={(props) => <Link href="/signup" {...props} />}>
          Sign up
        </Anchor>
      </Text>
    </Stack>
  );
}
