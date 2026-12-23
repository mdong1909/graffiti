import { dayLabel, dayNumber, daySentence, fullDayLabel } from "@graffiti/shared/time/time.ts";
import { CalendarBlankIcon, CalendarXIcon } from "@phosphor-icons/react";
import { useContext } from "react";

import { HeadingDay, TimePlace } from "./timePlace.ts";
import { useNow, useTimeClock } from "./TimeProvider.tsx";
import { TimeText } from "./TimeText.tsx";

/**
 * A day with no time of day: a due date, a start date, a birthday. In a list it's "Today",
 * "Yesterday", "Tomorrow", the weekday within a week ("Thu"), then the date ("Dec 20"); in a
 * sentence, "on Dec 20". The whole date shows on hover and focus. Never hours. Renders nothing
 * until the time is known (see `TimeProvider`). With `due` it's when something is due, and a
 * calendar leads it everywhere, so it never reads as when the thing was made. In a column of times
 * that's all ("Tomorrow"), and so it is beside a fact's label; alone, it says so ("Due tomorrow";
 * `TimePlace`). Once the day has passed the calendar is crossed out and it's red ("Was due Mon").
 * As a fact, any date is led by the calendar, since every fact has a mark. Under a heading that names the
 * same day (`DayGroup`) it isn't drawn, unless it's when something is due.
 */
export function CalendarDate({
  at,
  verb,
  due = false,
  sentence = false,
  focusable = false,
}: {
  /** The day, as any moment in it, in ms since the epoch. */
  at: number;
  /** When something is due: the calendar, "Due" in the tip, and crossed out and red once past. */
  due?: boolean | undefined;
  /** What the day is of, said first in the tip: "Due", "Started". */
  verb?: string | undefined;
  /** Words for a sentence ("Started on Dec 20, 2024"), in the sentence's size and color. */
  sentence?: boolean | undefined;
  /** In the tab order, for a date that isn't inside a link. */
  focusable?: boolean | undefined;
}) {
  const now = useNow();
  const clock = useTimeClock();
  const place = useContext(TimePlace);
  const headingDay = useContext(HeadingDay);
  if (now === null) {
    return null;
  }
  const named =
    headingDay !== null && dayNumber(at, clock.timeZone) === dayNumber(headingDay, clock.timeZone);
  if (named && !due && !sentence) {
    return null;
  }
  const full = fullDayLabel(at, clock);
  const said = verb ?? (due ? "Due" : undefined);
  const day = dayLabel(at, now, clock);
  // How many days ahead it is, below zero once it's past.
  const ahead = dayNumber(at, clock.timeZone) - dayNumber(now, clock.timeZone);
  const late = due && ahead < 0;
  // "Due tomorrow", but "Due Thu" and "Due Dec 20".
  const phrase = `${late ? "Was due" : "Due"} ${Math.abs(ahead) <= 1 ? day.toLowerCase() : day}`;
  return (
    <TimeText
      at={at}
      label={
        sentence
          ? daySentence(at, now, clock)
          : due && place !== "column" && place !== "fact"
            ? phrase
            : day
      }
      tip={said ? `${said} ${full}` : full}
      icon={
        (due || place === "fact") && !sentence
          ? late
            ? CalendarXIcon
            : CalendarBlankIcon
          : undefined
      }
      tone={late ? "late" : "dimmed"}
      sentence={sentence}
      href={undefined}
      focusable={focusable}
    />
  );
}
