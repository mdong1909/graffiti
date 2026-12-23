import { dayHeading } from "@graffiti/shared/time/time.ts";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { DayDivider } from "./DayDivider.tsx";
import { HeadingDay } from "./timePlace.ts";
import { useNow, useTimeClock } from "./TimeProvider.tsx";

/**
 * One day of a list grouped by day: its heading (`DayDivider`: "Today", "Yesterday", "Wednesday",
 * "Mon, Dec 1"), then its rows, whose times leave out what the heading says. Under an earlier day a
 * `RelativeTime` says the time of day ("4:12 PM"); under Today it keeps "6m" and "3h". Split the
 * list with `splitByDay` (`@graffiti/shared/time/time.ts`) and draw one of these per run, inside a `RowList`,
 * or with `heading` around a card for each day. Rows show alone until the time is known.
 */
export function DayGroup({
  at,
  heading,
  undated,
  children,
}: {
  /** The day, as any moment in it, in ms since the epoch; null for items with no time. */
  at: number | null;
  /** The heading's level, for a day over a card of its own rather than inside a list. */
  heading?: 2 | 3 | undefined;
  /** What items with no time go under: "Earlier" unless it's something more exact. */
  undated?: string | undefined;
  children?: ReactNode;
}) {
  const now = useNow();
  const clock = useTimeClock();
  return (
    <HeadingDay value={at}>
      {now !== null && (
        <DayDivider heading={heading}>
          {at === null
            ? (undated ??
              fbs("Earlier", "Heading in a list grouped by day, over what has no known time"))
            : dayHeading(at, now, clock)}
        </DayDivider>
      )}
      {children}
    </HeadingDay>
  );
}
