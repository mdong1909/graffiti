import { Button } from "@graffiti/ui/primitives/button";
import { Box, Stack, Text, Title } from "@mantine/core";
import { Link } from "@void/react";

export default function CheckEmailPage() {
  return (
    <Stack gap="md" w="100%" maw="32rem">
      <Stack gap="xs">
        <Title order={1}>Email sent!</Title>

        <Text c="dimmed" size="sm">
          A password reset email has been sent, if you have an account you should see it in your
          inbox shortly.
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
