import { Group, Text } from "@mantine/core";
import { ArrowDownIcon, ArrowUpIcon } from "@phosphor-icons/react";

/** How much a cost went up or down, in percent. Up is red. */
export const ChangeCell = ({ percent }: { percent: number }) => {
  if (percent === 0) {
    return (
      <Text size="sm" c="dimmed">
        No change
      </Text>
    );
  }

  const isUp = percent > 0;
  const ChangeIcon = isUp ? ArrowUpIcon : ArrowDownIcon;

  return (
    <Group gap={4} wrap="nowrap" c={isUp ? "var(--mantine-color-red-text)" : undefined}>
      <ChangeIcon size={12} weight="bold" role="img" aria-label={isUp ? "Up" : "Down"} />
      <Text size="sm">{Math.abs(percent)}%</Text>
    </Group>
  );
};
