import { Anchor, Stack, Text, Title } from "@mantine/core";
import { Link } from "@void/react";

import { ForgotPasswordForm } from "~/components/forms/forgot-password";

export default function ForgotPasswordPage() {
  return (
    <Stack gap="md" w="100%" maw="32rem">
      <Stack gap="xs">
        <Title order={1}>Forgot your password?</Title>

        <Text c="dimmed" size="sm">
          No worries, it happens! Enter your email and we'll email you a special link to reset your
          password.
        </Text>
      </Stack>

      <ForgotPasswordForm />

      <Text c="dimmed" size="sm" ta="center" mt="xs">
        Remembered your password?{" "}
        <Anchor c="accent" renderRoot={(props) => <Link href="/signin" {...props} />}>
          Sign In
        </Anchor>
      </Text>
    </Stack>
  );
}
