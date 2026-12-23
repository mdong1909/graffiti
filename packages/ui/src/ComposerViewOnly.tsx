import { LockSimpleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./Composer.module.css";

/**
 * What someone who can read a thread but not write to it has in the composer's place: one line
 * saying who can steer, never a disabled field nobody can type into, and an `action` they can
 * take instead (ask in a side chat, propose a message).
 */
export function ComposerViewOnly({
  action,
  children,
}: {
  action?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <div className={classes.viewOnly}>
      <LockSimpleIcon size={16} style={{ flex: "none" }} aria-hidden />
      <span>{children}</span>
      {action && <span className={classes.viewOnlyAction}>{action}</span>}
    </div>
  );
}
