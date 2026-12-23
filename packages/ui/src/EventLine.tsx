import type { ReactNode } from "react";

import { TimePlace } from "./timePlace.ts";

import classes from "./EventLine.module.css";

/**
 * One thing that happened, on one line: its mark, a sentence saying what happened, the face of
 * who did it, and how long ago. For catch-up lists and activity, where each line is a sentence
 * rather than a titled row (that's `ListRow`). On a phone the sentence wraps to a second line
 * instead of cutting off, and the face drops from the end: a `LineFace` in the sentence shows it
 * there instead. The mark and the time stay.
 */
export function EventLine({
  mark,
  face,
  time,
  title,
  children,
}: {
  /** What kind of thing happened: a `Mark` at `xs`. */
  mark: ReactNode;
  /** Who did it: an avatar at 20px. */
  face?: ReactNode | undefined;
  /** How long ago, short: "18m", "3h". */
  time?: ReactNode | undefined;
  /** The sentence in full, for its tooltip when the line cuts it short. */
  title?: string | undefined;
  /** What happened, as a sentence, with what it's about in bold or a reference. */
  children: ReactNode;
}) {
  return (
    <div className={classes.line}>
      <span className={classes.mark}>{mark}</span>
      <span className={classes.sentence} title={title}>
        {children}
      </span>
      {face !== undefined && face !== null && <span className={classes.face}>{face}</span>}
      <span className={classes.time}>
        <TimePlace value="column">{time}</TimePlace>
      </span>
    </div>
  );
}

/**
 * Who did it, in the sentence of an `EventLine`: their face at 16px, before their name, or first when
 * the sentence doesn't name them. It shows only on a phone, where the line drops its own `face`.
 */
export function LineFace({ children }: { children: ReactNode }) {
  return <span className={classes.inline}>{children}</span>;
}
