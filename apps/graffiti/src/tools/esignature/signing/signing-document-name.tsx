import { Group, Text } from "@mantine/core";
import { FileTextIcon } from "@phosphor-icons/react";

/**
 * The document a recipient page is about, on one quiet line over its title. A long name is cut
 * short; the whole of it shows on hover.
 */
export const SigningDocumentName = ({ title }: { title: string }) => (
  <Group gap={6} wrap="nowrap" maw="100%" c="dimmed" title={title}>
    <FileTextIcon size={14} aria-hidden />

    <Text size="xs" fw={500} truncate>
      {title}
    </Text>
  </Group>
);
