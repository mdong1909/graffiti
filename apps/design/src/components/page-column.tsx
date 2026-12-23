import { Container, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

type PageColumnProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

/** A page's title over its content, in one readable column. */
export const PageColumn = ({ title, description, children }: PageColumnProps) => (
  <Container size={760} w="100%" px="md" py="xl">
    <Stack gap="lg">
      <Stack gap={2}>
        <Title order={1}>{title}</Title>
        {description && (
          <Text c="dimmed" size="sm">
            {description}
          </Text>
        )}
      </Stack>
      {children}
    </Stack>
  </Container>
);
