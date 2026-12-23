import type { FeedbackKind } from "@graffiti/shared/feedback/feedback.ts";
import { FEEDBACK_KIND_LABELS } from "@graffiti/shared/feedback/labels.ts";
import { FEEDBACK_KIND_ICONS } from "@graffiti/shell/feedback/client/index.ts";
import { Mark } from "@graffiti/ui/Mark";
import { Group, Text } from "@mantine/core";

/** Bug, Idea, Question or Praise, with its icon. */
export const FeedbackKindLabel = ({ kind }: { kind: FeedbackKind }) => {
  const { label, color } = FEEDBACK_KIND_LABELS[kind];

  return (
    <Group gap={8} wrap="nowrap">
      <Mark size="xs" color={color} icon={FEEDBACK_KIND_ICONS[kind]} />
      <Text size="sm">{label}</Text>
    </Group>
  );
};
