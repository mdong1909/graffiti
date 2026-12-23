import { Group, Stack, Text } from "@mantine/core";
import { TargetIcon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

import { Badge } from "./Badge.tsx";

/**
 * What an approval covers: its scope as a tag (a string), or the control that picks it, then a
 * note on what that covers.
 *
 * ```tsx
 * <ApprovalScope scope="This version" note="A later version asks again." />
 * ```
 */
export function ApprovalScope({
  scope,
  note,
}: {
  scope: ReactNode;
  note: ReactNode;
}): ReactElement {
  return (
    <Stack gap={6}>
      <Group gap={8}>
        <TargetIcon size={14} color="var(--mantine-color-blue-6)" />
        <Text size="xs" fw={600}>
          Approves
        </Text>
        {typeof scope === "string" ? (
          <Badge size="xs" tone="info">
            {scope}
          </Badge>
        ) : (
          scope
        )}
      </Group>
      <Text size="xs" c="dimmed">
        {note}
      </Text>
    </Stack>
  );
}
