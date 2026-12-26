import type { ReactNode } from "react";

import { PlaceholderShape, PlaceholderText } from "./loading/Placeholder.tsx";
import { TimePlace } from "./timePlace.ts";

import classes from "./EventLine.module.css";

/**
 * One thing that happened, on one line: its mark, a sentence saying what happened, the face of
 * who did it, and how long ago. For catch-up lists and activity, where each line is a sentence
 * rather than a titled row (that's `ListRow`). On a phone the sentence wraps to a second line
 * instead of cutting off, and the face drops from the end: a `LineFace` in the sentence shows it
 * there instead. The mark and the time stay.
 *
 * `quiet` is a feed's look: smaller and dimmed, so what each line is about stands out down a long
 * list. Its mark is part of the sentence, which on a phone runs on under it.
 */
export function EventLine({
  mark,
  face,
  time,
  title,
  quiet = false,
  children,
}: {
  /** What kind of thing happened: a `Mark` at `xs`. Leave it out where the sentence's reference has its icon. */
  mark?: ReactNode | undefined;
  /** Who did it: an avatar at 20px. */
  face?: ReactNode | undefined;
  /** How long ago, short: "18m", "3h". */
  time?: ReactNode | undefined;
  /** The sentence in full, for its tooltip when the line cuts it short. */
  title?: string | undefined;
  /** Dims all but what it's about, for a feed. */
  quiet?: boolean | undefined;
  /** What happened, as a sentence, with what it's about in bold or a reference. */
  children: ReactNode;
}) {
  return (
    <div className={classes.line} data-quiet={quiet ? "" : undefined}>
      {!quiet && mark !== undefined && <span className={classes.mark}>{mark}</span>}
      <span className={classes.sentence} title={title}>
        {quiet && mark !== undefined && <span className={classes.mark}>{mark}</span>}
        {children}
      </span>
      {face !== undefined && face !== null && <span className={classes.face}>{face}</span>}
      <span className={classes.time}>
        <TimePlace value="column">{time}</TimePlace>
      </span>
    </div>
  );
}

/** A quiet `EventLine` before its data is in, as tall as a loaded one. */
export function EventLinePlaceholder() {
  return (
    <EventLine quiet mark={<PlaceholderShape width={20} />} time={<PlaceholderText width={22} />}>
      <PlaceholderText width={200} />
    </EventLine>
  );
}

/**
 * Who did it, in the sentence of an `EventLine`: their face at 16px, before their name, or first when
 * the sentence doesn't name them. It shows only on a phone, where the line drops its own `face`.
 */
export function LineFace({ children }: { children: ReactNode }) {
  return <span className={classes.inline}>{children}</span>;
}
