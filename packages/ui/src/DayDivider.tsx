import type { ReactNode } from "react";

import classes from "./ListRow.module.css";

/**
 * A dimmed label between groups in a `RowList`, or any list of lines: "Ongoing", "Today",
 * "Yesterday". Only for lists long enough to span groups; a short list reads fine from its times
 * alone. A list whose lines have no inset of their own sets `--day-divider-inset: 0`.
 *
 * Over a day that holds its own list or cards (a feed's day in a card of its own), pass `heading`
 * and it's that day's heading, outside any list, in the same look.
 *
 * `count` follows the label with how many are under it, only when that's news, as a `Section`'s
 * does, and nothing over the list counts something else; never write it into the label.
 */
export function DayDivider({
  heading,
  count,
  children,
}: {
  /** The heading's level, for a label over a day's own list rather than inside one. */
  heading?: 2 | 3 | undefined;
  /** How many are under it, only when the number is news. */
  count?: number | undefined;
  children: ReactNode;
}) {
  const label =
    count === undefined ? (
      children
    ) : (
      <>
        {children}
        <span className={classes.dividerCount}>{count}</span>
      </>
    );
  if (heading) {
    const Heading = heading === 2 ? "h2" : "h3";
    return (
      <Heading className={classes.divider} data-heading="">
        {label}
      </Heading>
    );
  }
  return <li className={classes.divider}>{label}</li>;
}
