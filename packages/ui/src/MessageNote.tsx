import type { ReactNode } from "react";

import classes from "./MessageRow.module.css";

/**
 * A quiet word beside a message's author about where it came from, for `MessageRow`'s `state`:
 * "Proposed by Priya" with her photo. A state that needs attention (Stopped, Not sent) is a
 * `Badge` instead.
 */
export function MessageNote({ mark, children }: { mark?: ReactNode; children: ReactNode }) {
  return (
    <span className={classes.note}>
      {mark}
      <span>{children}</span>
    </span>
  );
}
