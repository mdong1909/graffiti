import type { ReactNode } from "react";

import { TimePlace } from "./timePlace.ts";

import classes from "./MessageRow.module.css";

/**
 * What happened between two messages, on one line: "Ana marked this Planned 2 days ago". Its `mark`
 * (an icon, a `StatusDot`) sits in the messages' gutter and its sentence starts where their text
 * does, so give it their `size`; without one it's a line on its own. The message after it names its
 * author again.
 */
export function MessageEventLine({
  mark,
  size,
  children,
}: {
  mark: ReactNode;
  /** The gutter of the `MessageRow`s around it. */
  size?: 28 | 32 | 36 | undefined;
  children: ReactNode;
}) {
  return (
    <div className={classes.event} data-size={size}>
      <span className={classes.eventMark} aria-hidden>
        {mark}
      </span>
      <div>
        <TimePlace value="conversation">{children}</TimePlace>
      </div>
    </div>
  );
}
