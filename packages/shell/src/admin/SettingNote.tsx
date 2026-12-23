import { Group, Text } from "@mantine/core";
import { NoteIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

/** A level's note, which everyone it affects reads, in quotes after a note mark. */
export function SettingNote({ note }: { note: string }): ReactElement {
  return (
    <Group component="span" gap={6} wrap="nowrap" align="flex-start">
      <NoteIcon size={14} style={{ flex: "none", marginTop: 3 }} />
      <Text span size="sm">
        “{note}”
      </Text>
    </Group>
  );
}
