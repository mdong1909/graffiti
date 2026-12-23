import { clockLabel, exactLabel, timeOfDayLabel } from "@graffiti/shared/time/time.ts";
import { useContext } from "react";

import { PermalinkTime } from "./permalink.ts";
import { TimePlace } from "./timePlace.ts";
import { useNow, useTimeClock } from "./TimeProvider.tsx";
import { TimeText } from "./TimeText.tsx";

/**
 * A time of day, where the clock time itself matters: a message in a conversation, on call
 * until, busy until. "3:42 PM" today, "Tue 9:00 AM" within a week, "Dec 20, 9:00 AM" beyond,
 * or the time alone under a heading that already says the day (`timeOnly`). The exact time
 * shows on hover and focus. Inside an item with a permalink (`MessageRow`), the time links there.
 * Renders nothing until the time is known (see `TimeProvider`).
 */
export function ClockTime({
  at,
  verb,
  timeOnly = false,
  sentence = false,
  focusable = false,
  timeZone,
}: {
  /** When, in ms since the epoch. */
  at: number;
  /** What the time is of, said first in the tip: "Sent", "On call until". */
  verb?: string | undefined;
  /** The time alone, under a heading that says the day. */
  timeOnly?: boolean | undefined;
  /** In the sentence's size and color ("Busy until 3:00 PM"). */
  sentence?: boolean | undefined;
  /** In the tab order, for a time that isn't inside a link. */
  focusable?: boolean | undefined;
  /** An IANA zone to tell the time in instead of the reader's, such as someone's local time. */
  timeZone?: string | undefined;
}) {
  const now = useNow();
  const itemHref = useContext(PermalinkTime);
  const period = useContext(TimePlace) !== "gutter";
  const readerClock = useTimeClock();
  const clock = timeZone ? { ...readerClock, timeZone } : readerClock;
  if (now === null) {
    return null;
  }
  const exact = exactLabel(at, clock);
  return (
    <TimeText
      at={at}
      label={timeOnly ? timeOfDayLabel(at, clock, { period }) : clockLabel(at, now, clock)}
      tip={verb ? `${verb} ${exact}` : exact}
      sentence={sentence}
      href={itemHref}
      focusable={focusable}
    />
  );
}
