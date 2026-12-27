import type { TagChoice } from "@graffiti/shared/tags/vocabulary.ts";
import { Button, Checkbox, Group, Stack, Text, ScrollArea } from "@mantine/core";
import { TagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Badge } from "./Badge.tsx";

type Props = {
  choices: ReadonlyArray<TagChoice>;
  busy?: boolean;
  onChange?: ((id: string, applied: boolean | null) => void) | undefined;
};

export const RecordTagPicker = ({ choices, busy, onChange }: Props) => {
  const [editing, setEditing] = useState(false);
  const active = choices.filter(isActive);
  return (
    <Stack gap="xs">
      <Group gap={6}>
        <Text size="sm" fw={500}>
          Tags
        </Text>
        {active.map((tag) => (
          <Badge key={tag.id}>{tag.name}</Badge>
        ))}
        {!active.length && (
          <Text size="sm" c="dimmed">
            None
          </Text>
        )}
        {onChange && choices.length > 0 && (
          <Button
            leftSection={<TagIcon size={16} />}
            size="compact-sm"
            variant="subtle"
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            {editing ? "Done" : "Edit tags"}
          </Button>
        )}
      </Group>
      {editing && onChange && (
        <ScrollArea.Autosize mah={260}>
          <Stack gap="xs">
            {choices.map((tag) => (
              <Group key={tag.id} justify="space-between" wrap="nowrap">
                <Checkbox
                  label={tag.name}
                  checked={isActive(tag)}
                  description={
                    tag.decision === null
                      ? tag.source
                      : tag.decision
                        ? "Added manually"
                        : "Excluded"
                  }
                  disabled={busy}
                  onChange={(event) => onChange(tag.id, event.currentTarget.checked)}
                />
                {tag.decision !== null && (
                  <Button
                    variant="subtle"
                    color="gray"
                    size="compact-xs"
                    disabled={busy}
                    aria-label={`Reset ${tag.name}`}
                    onClick={() => onChange(tag.id, null)}
                  >
                    Reset
                  </Button>
                )}
              </Group>
            ))}
          </Stack>
        </ScrollArea.Autosize>
      )}
    </Stack>
  );
};
const isActive = (tag: TagChoice) => tag.decision ?? tag.source !== null;
