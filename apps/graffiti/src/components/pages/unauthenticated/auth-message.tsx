import { Box, Stack, Title } from "@mantine/core";
import type { ReactNode } from "react";

export type AuthMessageProps = {
  title: ReactNode;
  children: ReactNode;
  action?: ReactNode;
};

/** A titled message on an unauthenticated page, with its description and an optional action below. */
export const AuthMessage = ({ title, children, action }: AuthMessageProps) => (
  <Stack gap="md" w="100%" maw="32rem">
    <Stack gap="xs">
      <Title order={1}>{title}</Title>

      {children}
    </Stack>

    {action && <Box>{action}</Box>}
  </Stack>
);
