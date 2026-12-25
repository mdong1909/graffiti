import type { ReactNode } from "react";

import classes from "./CornerNotice.module.css";

/**
 * Holds a notice, like `UpdateNotice` or `UploadNotice`, in the window's bottom right corner while the page
 * stays usable. A phone gets it across the bottom, clear of the tab bar.
 */
export function CornerNotice({
  isOverDialogs = false,
  children,
}: {
  /** For one that still matters with a dialog or a side panel open, which would cover it. */
  isOverDialogs?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <div
      className={classes.corner}
      data-corner-notice
      data-over-dialogs={isOverDialogs || undefined}
    >
      {children}
    </div>
  );
}
