import type { PositiveColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import { Group, Paper, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Mark } from "./Mark.tsx";

import classes from "./EmptyNote.module.css";

/**
 * What a section or list says in its place when it has nothing: a row, padded like one, so an
 * empty list is as tall as a one-line row and nothing jumps when the first item arrives. `icon`
 * sits in a row's mark slot, gray by default; `color` tints it (`positive` with
 * `CheckCircleIcon` when empty is good news). The line is dimmed, and `action`, a link to the next step, ends the
 * row. `bordered` draws it in the card the list would have had (`RowList bordered`). `flush`
 * drops the row's side inset, so the mark lines up with headings and cards beside it, for a note
 * on the page or in a container that already pads its content.
 */
export function EmptyNote({
  icon,
  color = "gray",
  bordered = false,
  flush = false,
  action,
  className,
  "data-testid": testId,
  children,
}: {
  /** What's empty, drawn in a 28px `Mark`. */
  icon?: Icon | undefined;
  color?: ToolColor | "gray" | PositiveColor | undefined;
  bordered?: boolean | undefined;
  /** No side inset: the mark sits at the edge of the content around it. */
  flush?: boolean | undefined;
  /** The next step, as an `Anchor`, at the row's end. */
  action?: ReactNode | undefined;
  /** On the outermost element: the card, or the row itself. */
  className?: string | undefined;
  "data-testid"?: string | undefined;
  children: ReactNode;
}) {
  const note = (
    <Group
      gap="sm"
      wrap="nowrap"
      py="var(--graffiti-row-padding-block)"
      px={flush ? 0 : "var(--graffiti-row-padding-inline)"}
      className={bordered || !className ? classes.note : `${classes.note} ${className}`}
      data-testid={testId}
    >
      {icon && <Mark color={color} icon={icon} size="sm" />}
      <Text size="sm" c="dimmed" style={{ flex: 1, minWidth: 0, textWrapStyle: "balance" }}>
        {children}
      </Text>
      {action}
    </Group>
  );
  return bordered ? (
    <Paper withBorder radius="lg" className={className}>
      {note}
    </Paper>
  ) : (
    note
  );
}
