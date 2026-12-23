import type { ReactNode } from "react";

import classes from "./RowSummary.module.css";

/**
 * A row's second line, when it says more than one thing: a slot for each kind of fact, always in
 * this order, so nothing separates them and a list lines up down its rows. A mark, an ID in
 * monospace, and a face with a name each look like what they are, and only `text` is plain words.
 * There's one `text`, so two gray phrases can never sit side by side: pick the one the row's mark
 * and title don't already say. It comes last, is cut short first, and drops out on a phone with no
 * room for it, which is why the counts come before it.
 *
 * A row that says one thing passes it to `ListRow`'s `summary` as it is. Why a row is listed is
 * its `status`, and a date is its `time`; neither goes here.
 *
 * ```tsx
 * <ListRow title={issue.title} summary={<RowSummary id={issue.key} who={<PersonName person={assignee} size="xs" />} />} />
 * ```
 */
export function RowSummary({
  mark,
  id,
  who,
  counts,
  text,
}: {
  /** What needs someone, drawn small: a `PriorityMark`, a state's icon. */
  mark?: ReactNode;
  /** The ID people paste: a ticket's key, a change's number, a commit. */
  id?: string | null | undefined;
  /** A `PersonName` or a `TeamName mark`, at size `xs`; two when the row has both. */
  who?: ReactNode;
  /** Likes, comments, votes: each a small icon with its number. */
  counts?: ReactNode;
  /** The one fact in words. */
  text?: ReactNode;
}) {
  if (!mark && !id && !who && !counts && !text) {
    return null;
  }
  return (
    <span className={classes.root}>
      {mark && <span className={classes.mark}>{mark}</span>}
      {id && <span className={classes.id}>{id}</span>}
      {who && <span className={classes.who}>{who}</span>}
      {counts && <span className={classes.counts}>{counts}</span>}
      {text && <span className={classes.text}>{text}</span>}
    </span>
  );
}
