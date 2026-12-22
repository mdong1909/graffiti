import { cn } from "@graffiti/ui/lib/utils";
import { Box, Flex, Text, Title } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";

import { SendConfirmationEmailForm } from "~/components/forms/send-confirmation-email";

import classes from "~/components/pages/unauthenticated/auth-page.module.css";

export default function UnverifiedAccount() {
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
          Confirm email
        </Title>

        <Text c="dimmed" mt="md">
          To gain access to your account, please confirm your email address by clicking on the
          confirmation link from your inbox.
        </Text>

        <Text c="dimmed" mt="md">
          If you don't find the confirmation link in your inbox, you can request a new one below.
        </Text>

        <SendConfirmationEmailForm />
      </Box>
    </Flex>
  );
}
