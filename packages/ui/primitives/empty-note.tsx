import { Group, Paper, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Mark } from "./mark";
import type { MarkColor } from "./mark";

import classes from "./empty-note.module.css";

type EmptyNoteProps = {
  /** What's empty, drawn in a 28px `Mark`. */
  icon?: Icon;
  /** Gray by default; `positive` with `CheckCircleIcon` when empty is good news. */
  color?: MarkColor;
  /** Drawn in the card the list would have had. */
  bordered?: boolean;
  /** No side inset, so the mark lines up with headings and cards beside it. */
  flush?: boolean;
  /** The next step, a link or small button at the row's end. */
  action?: ReactNode;
  className?: string;
  "data-testid"?: string;
  children: ReactNode;
};

/**
 * Gravity's empty state: what a section or list says in its place when it has nothing. It's a
 * row, padded like one, so an empty list is as tall as a one-line row and nothing jumps when the
 * first item arrives.
 */
export const EmptyNote = ({
  icon,
  color = "gray",
  bordered = false,
  flush = false,
  action,
  className,
  "data-testid": testId = "empty-note",
  children,
}: EmptyNoteProps) => {
  const note = (
    <Group
      gap="sm"
      wrap="nowrap"
      className={bordered ? classes.note : `${classes.note} ${className ?? ""}`.trim()}
      data-flush={flush || undefined}
      data-testid={testId}
    >
      {icon && <Mark color={color} icon={icon} size="sm" />}
      <Text size="sm" c="dimmed" className={classes.text}>
        {children}
      </Text>
      {action}
    </Group>
  );

  if (!bordered) {
    return note;
  }

  return (
    <Paper withBorder radius="lg" className={className}>
      {note}
    </Paper>
  );
};
