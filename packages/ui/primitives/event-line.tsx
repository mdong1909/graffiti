import type { ReactNode } from "react";

import classes from "./event-line.module.css";

type EventLineProps = {
  /** What kind of thing happened: a `Mark` at `xs`. */
  mark: ReactNode;
  /** How long ago, short: "18m ago", "3 hr. ago". */
  time?: ReactNode;
  /** The sentence in full, for its tooltip when the line cuts it short. */
  title?: string;
  /** What happened, as a sentence. */
  children: ReactNode;
};

/**
 * Gravity's event line: one thing that happened, on one line, with its mark and how long ago. For
 * activity, where each entry is a sentence rather than a titled row (that's `ListRow`). On a phone
 * the sentence wraps to a second line instead of cutting off.
 */
export const EventLine = ({ mark, time, title, children }: EventLineProps) => (
  <div className={classes.line}>
    <span className={classes.mark}>{mark}</span>
    <span className={classes.sentence} title={title}>
      {children}
    </span>
    {time && <span className={classes.time}>{time}</span>}
  </div>
);
