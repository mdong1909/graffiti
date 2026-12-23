import { Group, Text } from "@mantine/core";
import { LockIcon } from "@phosphor-icons/react";
import type { ReactElement, ReactNode } from "react";

/**
 * Who may answer an approval card, as a locked line under its note field and above its answers.
 *
 * ```tsx
 * <ApprovalLock>Evan or a maintainer can answer.</ApprovalLock>
 * ```
 */
export function ApprovalLock({ children }: { children: ReactNode }): ReactElement {
  return (
    <Group gap={6} wrap="nowrap" align="flex-start">
      <LockIcon size={13} color="var(--mantine-color-dimmed)" style={{ flexShrink: 0 }} />
      <Text size="xs" c="dimmed">
        {children}
      </Text>
    </Group>
  );
}
