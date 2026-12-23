import { Group, Text, UnstyledButton } from "@mantine/core";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";

/**
 * Resets every setting a panel or page holds, drawn only while one differs from its default. It
 * sits in the header beside the close button; each setting's own reset is on its `ChoiceField`.
 */
export function ResetToDefaults({
  changed,
  onReset,
}: {
  /** Whether any setting differs from its default. */
  changed: boolean;
  onReset: () => void;
}) {
  if (!changed) {
    return null;
  }
  return (
    <UnstyledButton onClick={onReset}>
      <Group gap={5} wrap="nowrap">
        <ArrowCounterClockwiseIcon size={12} aria-hidden />
        <Text fz="xs" fw={500} style={{ whiteSpace: "nowrap", userSelect: "none" }}>
          Reset to defaults
        </Text>
      </Group>
    </UnstyledButton>
  );
}
