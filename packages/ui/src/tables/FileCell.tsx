import { Group, Text } from "@mantine/core";
import { FileTextIcon, WarningIcon } from "@phosphor-icons/react";

type FileCellProps = {
  name: string;
  /** What's wrong with it, "Expired Dec 1". */
  problem?: string;
};

export const FileCell = ({ name, problem }: FileCellProps) => (
  <Group gap={8} wrap="nowrap">
    {problem ? (
      <WarningIcon size={16} weight="fill" color="var(--mantine-color-yellow-text)" />
    ) : (
      <FileTextIcon size={16} />
    )}
    <div>
      <Text size="sm">{name}</Text>
      {problem && (
        <Text size="xs" c="dimmed">
          {problem}
        </Text>
      )}
    </div>
  </Group>
);
