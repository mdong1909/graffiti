import { Group, rem } from "@mantine/core";
import type { ReactNode } from "react";

const GAPS = { rowGap: rem(10), columnGap: rem(14) };

/** A control's height, which each side's first row has at least, so both center on one line. */
const FIRST_ROW = rem(36);

/**
 * The first row of a tool's home when it has a filter, tabs, or a line of its own: those on the
 * left, taking the room, and the page's actions (Add, Upload) at the right end.
 */
export function ToolHomeToolbar({
  actions,
  children,
}: {
  actions?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    // Top-aligned, so when the left side wraps, the actions stay on its first row. Controls sit
    // 14px apart and wrapped rows 10px, a little tighter, so a wrapped row reads as the same bar.
    <Group wrap="wrap" align="flex-start" style={GAPS}>
      <Group
        wrap="wrap"
        align="center"
        style={{ ...GAPS, flex: "1 1 320px", minWidth: 0 }}
        mih={FIRST_ROW}
      >
        {children}
      </Group>
      {actions && (
        <Group gap="xs" mih={FIRST_ROW} style={{ flex: "none", marginLeft: "auto" }}>
          {actions}
        </Group>
      )}
    </Group>
  );
}
