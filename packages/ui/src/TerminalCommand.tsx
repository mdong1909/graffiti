import { Group, Paper, Text } from "@mantine/core";
import { TerminalWindowIcon } from "@phosphor-icons/react";

import { CopyButton } from "./CopyButton.tsx";

/**
 * A command to run in a terminal, one line or several, with a button that copies it whole. A long
 * line scrolls rather than wraps, so one command never reads as two, and fades at the end where
 * there's more. `copies={false}` leaves the button out, for a command that doesn't work yet.
 *
 * ```tsx
 * <TerminalCommand command="cfi search rate limits" />
 * ```
 */
export function TerminalCommand({
  command,
  copies = true,
}: {
  command: string;
  copies?: boolean | undefined;
}) {
  return (
    <Paper withBorder radius="md" pl="sm" pr={4}>
      <Group gap="xs" wrap="nowrap" mih={34}>
        <TerminalWindowIcon size={16} style={{ flex: "none", opacity: 0.7 }} aria-hidden />
        <Text
          span
          size="xs"
          ff="monospace"
          flex={1}
          miw={0}
          py={7}
          pr={24}
          style={{
            whiteSpace: "pre",
            overflowX: "auto",
            scrollbarWidth: "none",
            maskImage: "linear-gradient(to right, black calc(100% - 24px), transparent)",
          }}
        >
          {command}
        </Text>
        {copies && <CopyButton value={command} label="Copy command" size={26} />}
      </Group>
    </Paper>
  );
}
