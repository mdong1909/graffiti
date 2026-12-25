import { Container, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

type PageColumnProps = {
  title: string;
  description?: string;
  /** How wide it gets, in pixels. */
  size?: number;
  children: ReactNode;
};

/** A page's title over its content, in one readable column. */
export const PageColumn = ({ title, description, size = 760, children }: PageColumnProps) => (
  <Container size={size} w="100%" px="md" py="xl">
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
