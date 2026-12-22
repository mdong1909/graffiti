import { Group, Text, UnstyledButton } from "@mantine/core";
import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./control-note.module.css";

export type ControlNoteTone = "error" | "warning" | "info" | "positive";

export type ControlNoteProps = {
  tone?: ControlNoteTone;
  /** What to do about it, after the words: Try again. */
  action?: { label: string; onClick: () => void };
  "data-testid"?: string;
  children?: ReactNode;
};

/**
 * Gravity's note about one control, under it or beside it: a save that failed (`error`, the
 * default), what just happened (`positive`: "Saved", "Email sent"), what it's about to do
 * (`warning`) or how it works (`info`). It replaces a toast: the feedback sits where the person
 * acted. Nothing renders without `children`, so place it unconditionally:
 * `<ControlNote>{error}</ControlNote>`. Errors are announced as alerts, the rest as status.
 * A line about a whole page is a `Notice`.
 */
export const ControlNote = ({
  tone = "error",
  action,
  "data-testid": testId,
  children,
}: ControlNoteProps) => {
  if (children === null || children === undefined || children === false || children === "") {
    return null;
  }

  const ToneIcon = ICONS[tone];

  return (
    <Group
      component="span"
      gap={6}
      wrap="nowrap"
      align="flex-start"
      role={tone === "error" ? "alert" : "status"}
      data-tone={tone}
      data-testid={testId}
      className={classes.note}
    >
      <ToneIcon size={14} weight="fill" className={classes.icon} aria-hidden />

      <Text span size="xs" className={classes.text}>
        {children}

        {action && (
          <>
            {" "}
            <UnstyledButton className={classes.action} onClick={action.onClick}>
              {action.label}
            </UnstyledButton>
          </>
        )}
      </Text>
    </Group>
  );
};

const ICONS = {
  error: WarningCircleIcon,
  warning: WarningIcon,
  info: InfoIcon,
  positive: CheckCircleIcon,
};
