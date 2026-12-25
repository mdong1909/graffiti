import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./composerParts.module.css";

/**
 * A line across the top of a `Composer`, on a quiet wash: the thread's goal, a restored draft.
 * Its icon, the words, and an action at the end (Clear, Discard).
 */
export function ComposerLine({
  icon: LineIcon,
  action,
  children,
}: {
  icon: Icon;
  action?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <div className={classes.line}>
      <LineIcon size={14} />
      <span className={classes.lineText}>{children}</span>
      {action}
    </div>
  );
}
