import {
  ageSentence,
  dayNumber,
  exactLabel,
  isAge,
  isFresh,
  momentLabel,
  momentSentence,
  timeOfDayLabel,
} from "@graffiti/shared/time/time.ts";
import { ClockIcon } from "@phosphor-icons/react";
import { useContext } from "react";

import { PlaceholderText, usePlaceholder } from "./loading/Placeholder.tsx";
import { PermalinkTime } from "./permalink.ts";
import { HeadingDay, TimePlace } from "./timePlace.ts";
import { useNow, useTimeClock } from "./TimeProvider.tsx";
import { TimeText } from "./TimeText.tsx";

/**
 * A moment: when something happened or will. It's short ("just now", "12m", "3h", "Yesterday",
 * "Tue", "Mar 4", "in 20m"); in a sentence it's words ("5 minutes ago", "on Monday"), and with
 * `age`, past a week, how long ago ("3 years ago"). Alone or beside other facts a clock leads it and
 * an age says "ago", so it reads as when and never as how long; in a column of times and beside an
 * author in a conversation it's plain. The component around it says which (`TimePlace`), never the
 * page. Under the heading of an earlier day (`DayGroup`) it's the time of day ("4:12 PM"), since the
 * heading has the day; under Today it keeps "6m" and "3h". The last 10 minutes are in full ink, except in a conversation. The exact time, with what
 * it's of, shows on hover and focus. With `href` the time is the link to its item, a
 * permalink; inside an item that has one (`MessageRow`'s meta, `RequestCard`'s time) it links there
 * without being told. Renders nothing until the time is known (see
 * `TimeProvider`). Inside a `Placeholder`, an `at` of `undefined` (not known yet) is a short
 * bar.
 */
export function RelativeTime({
  at,
  verb,
  sentence = false,
  age = false,
  href,
  focusable = false,
}: {
  /** When, in ms since the epoch; `undefined` while it isn't known. */
  at: number | undefined;
  /** What the time is of, said first in the tip: "Updated", "Posted". */
  verb?: string | undefined;
  /** Words for a sentence ("Changed 2 days ago"), in the sentence's size and color. */
  sentence?: boolean | undefined;
  /**
   * In a sentence, how long ago past a week ("Edited 3 years ago") rather than the date, for
   * when how old something is matters more than the day.
   */
  age?: boolean | undefined;
  /** Where the time links: its item's permalink. Underlined on hover and focus. */
  href?: string | undefined;
  /** In the tab order, for a time that isn't inside a link. A time with `href` always is. */
  focusable?: boolean | undefined;
}) {
  const now = useNow();
  const clock = useTimeClock();
  const placeholder = usePlaceholder();
  const itemHref = useContext(PermalinkTime);
  const place = useContext(TimePlace);
  const headingDay = useContext(HeadingDay);
  const alone = (place === "alone" || place === "fact") && !sentence;
  if (at === undefined) {
    return placeholder ? <PlaceholderText width={sentence ? 72 : alone ? 60 : 22} /> : null;
  }
  if (now === null) {
    return null;
  }
  const exact = exactLabel(at, clock);
  const day = dayNumber(at, clock.timeZone);
  const underItsDay =
    !sentence &&
    headingDay !== null &&
    day === dayNumber(headingDay, clock.timeZone) &&
    day !== dayNumber(now, clock.timeZone);
  return (
    <TimeText
      at={at}
      label={
        sentence
          ? (age ? ageSentence : momentSentence)(at, now, clock)
          : underItsDay
            ? timeOfDayLabel(at, clock)
            : momentLabel(at, now, clock)
      }
      icon={alone ? ClockIcon : undefined}
      suffix={alone && !underItsDay && isAge(at, now) ? "ago" : undefined}
      tone={!sentence && place !== "conversation" && isFresh(at, now) ? "fresh" : "dimmed"}
      tip={verb ? `${verb} ${exact}` : exact}
      sentence={sentence}
      href={href ?? itemHref}
      focusable={focusable}
    />
  );
}
