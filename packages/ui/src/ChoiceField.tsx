import { UnstyledButton } from "@mantine/core";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ContextMenu } from "./ContextMenu.tsx";

import classes from "./ChoiceField.module.css";

/**
 * A setting's label over its control, marking it while it differs from its default. Changed, the
 * accent dot follows its label, “Reset to Comfortable” ends its line, and its right-click menu
 * offers the same. The order is the rule for every setting: the label starts on the form's left
 * edge, with nothing before it, as every label in a dialog or panel does; its mark follows it; the
 * reset ends the line, icon first, as actions end a row.
 *
 * `ChoiceTiles`, `ChoiceSegments`, and `ChoiceSelect` draw one for their control; wrap any other
 * control (a color input, a switch) in one yourself.
 */
export function ChoiceField({
  label,
  changed = false,
  resetLabel,
  onReset,
  children,
}: {
  label: string;
  /** Whether the value differs from its default. */
  changed?: boolean | undefined;
  /** The default's name, as the reset says it: “Comfortable” reads “Reset to Comfortable”. */
  resetLabel?: string | undefined;
  /** Puts the default back; without it, a changed setting is marked but offers no reset. */
  onReset?: (() => void) | undefined;
  children: ReactNode;
}) {
  const reset = changed && onReset ? onReset : null;
  const words = resetLabel ? `Reset to ${resetLabel}` : "Reset to default";
  return (
    <ContextMenu
      label={label}
      actions={() =>
        reset
          ? [{ label: words, icon: ArrowCounterClockwiseIcon, group: "other", onSelect: reset }]
          : []
      }
    >
      <div className={classes.field}>
        <div className={classes.head}>
          <div className={classes.name}>
            <span className={classes.label}>{label}</span>
            {changed && <span className={classes.mark} aria-label="Changed" />}
          </div>
          {reset && (
            <UnstyledButton
              className={classes.reset}
              onClick={reset}
              aria-label={`Reset ${label} to ${resetLabel ?? "its default"}`}
            >
              <ArrowCounterClockwiseIcon size={11} aria-hidden />
              <span>{words}</span>
            </UnstyledButton>
          )}
        </div>
        {children}
      </div>
    </ContextMenu>
  );
}
