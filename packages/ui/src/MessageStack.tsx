import type { ReactNode } from "react";

import classes from "./MessageRow.module.css";

/**
 * A thread's messages and the lines between them, one under another: `MessageRow`s and
 * `MessageEventLine`s, with a composer last where there is one. A `continued` message sits close to
 * the one it carries on from, so the two read as one block, as do event lines in a row, and
 * everything else is set apart.
 */
export function MessageStack({ children }: { children: ReactNode }) {
  return <div className={classes.stack}>{children}</div>;
}
