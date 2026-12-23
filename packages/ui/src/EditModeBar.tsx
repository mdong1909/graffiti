import { Button } from "@mantine/core";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { DoneButton } from "./DoneButton.tsx";
import type { EditMode } from "./editMode/useEditMode.ts";

import classes from "./EditModeBar.module.css";

/**
 * The bar every edit mode works under (`useEditMode`): what's being changed and a hint, then the
 * mode's own buttons, Reset to defaults for a layout (or "Following the defaults" when there's
 * nothing to reset), Cancel for a draft, and Done, so every mode looks and ends the same way.
 *
 * On a page it's a dock stuck to the bottom of the screen while the mode is on. With `idle`, it's
 * that button at rest and becomes the bar where it stands; without, it arrives when the mode
 * starts. `stacked` fits it to a narrow column like a sidebar, with Done beside the title and the
 * rest under it.
 */
export function EditModeBar({
  mode,
  title,
  hint,
  error = false,
  defaults,
  stacked = false,
  idle,
  children,
}: {
  mode: EditMode;
  /** "Customize homepage". */
  title: string;
  hint?: ReactNode;
  /** Shows the hint as an error, like a change that didn't save. */
  error?: boolean | undefined;
  /** A layout's defaults: Reset to defaults while it's customized, a note while it isn't. */
  defaults?: { customized: boolean; reset: () => void } | undefined;
  stacked?: boolean | undefined;
  /** What stands in the dock's place at rest, usually the button that starts the mode. */
  idle?: ReactNode;
  /** The mode's own buttons, before Done. */
  children?: ReactNode;
}) {
  if (!mode.active) {
    return idle && !stacked ? <div className={classes.dock}>{idle}</div> : null;
  }
  const size = stacked ? "compact-sm" : "sm";
  const reset = defaults ? (
    defaults.customized ? (
      <Button
        size={stacked ? "compact-xs" : "sm"}
        variant="subtle"
        color="gray"
        leftSection={<ArrowCounterClockwiseIcon size={stacked ? 12 : 14} />}
        onClick={defaults.reset}
        className={classes.reset}
      >
        Reset to defaults
      </Button>
    ) : (
      <span className={classes.following}>Following the defaults</span>
    )
  ) : null;
  const cancel = mode.cancel ? (
    <Button size={size} variant="default" onClick={mode.cancel} disabled={mode.saving}>
      Cancel
    </Button>
  ) : null;
  const done = <DoneButton size={size} onClick={mode.done} loading={mode.saving} />;
  const heading = (
    <span className={classes.text}>
      <span className={classes.title}>{title}</span>
      {hint === undefined ? null : (
        <span className={classes.hint} data-error={error || undefined} role="status">
          {hint}
        </span>
      )}
    </span>
  );

  if (stacked) {
    return (
      <div className={classes.stacked}>
        <div className={classes.row}>
          {heading}
          {done}
        </div>
        {reset || children || cancel ? (
          <div className={classes.row}>
            {reset}
            {children}
            {cancel}
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <div className={classes.dock} data-editing data-appear={idle ? undefined : true}>
      {heading}
      {reset}
      {children}
      {cancel}
      {done}
    </div>
  );
}
