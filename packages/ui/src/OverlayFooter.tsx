import { footerMessage } from "@graffiti/shared/form.ts";
import type { ReactNode } from "react";

import classes from "./Overlay.module.css";

/**
 * The footer every dialog and floating panel closes on: a note or error at its start and the
 * buttons at its end, Cancel first and the main one last, in view while the body scrolls.
 * `Dialog` and `FloatingPanel` draw one from their `footer`, `note`, and `error`; render it
 * yourself, last in a `<form>` in the dialog's children, when the form's state lives in a
 * component inside the dialog, so the state resets each time it opens.
 */
export function OverlayFooter({
  note,
  error,
  children,
}: {
  /** A line at the start, like what happens on save. An `error` replaces it. */
  note?: ReactNode | undefined;
  error?: ReactNode | undefined;
  /** The buttons, secondary first and the primary last. */
  children?: ReactNode | undefined;
}) {
  const message = footerMessage(note, error);
  if (!message && !children) {
    return null;
  }
  return (
    <div className={classes.footer}>
      {message && (
        <div
          className={classes.message}
          data-error={message.kind === "error" || undefined}
          role={message.kind === "error" ? "alert" : undefined}
        >
          {message.content}
        </div>
      )}
      {children && <div className={classes.actions}>{children}</div>}
    </div>
  );
}
