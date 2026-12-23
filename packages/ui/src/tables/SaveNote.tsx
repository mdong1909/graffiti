import { Group, Text } from "@mantine/core";
import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react";

export type SaveState = "saved" | "saving" | "failed";

/** Whether what's being typed has been saved, for a page that saves as you go. */
export const SaveNote = ({ state }: { state: SaveState }) => (
  <Group gap={4} wrap="nowrap" role="status">
    {state === "saved" && (
      <CheckCircleIcon size={14} weight="fill" color="var(--mantine-color-positive-text)" />
    )}
    {state === "failed" && (
      <WarningCircleIcon size={14} weight="fill" color="var(--mantine-color-error)" />
    )}
    <Text size="sm" c={state === "failed" ? "var(--mantine-color-error)" : "dimmed"}>
      {WORDS[state]}
    </Text>
  </Group>
);

const WORDS: Record<SaveState, string> = {
  saved: "Saved",
  saving: "Saving…",
  failed: "Not saved",
};
