import { createContext } from "react";

/**
 * Where a time sits, which decides whether `RelativeTime` and `CalendarDate` draw its mark:
 *
 * - `alone`, by itself or beside other facts (under a title, in a header, on a hover card): the
 *   mark and words that say what kind of time it is ("3h ago" after a clock, "Due tomorrow").
 * - `column`, where times line up down a list: the label alone, since the column already says
 *   what they are. What's due and what's still running keep their marks.
 * - `fact`, the value of a labeled fact: the mark, then what the label doesn't say ("Due" beside a
 *   calendar and "Tomorrow", "Updated" beside a clock and "3h ago").
 * - `conversation`, beside a comment's or a message's author: the label alone and always dimmed,
 *   so the words are what's read.
 * - `gutter`, beside a message that continues the one above: `ClockTime`'s hour and minutes alone,
 *   as the gutter is no wider than a face and the first message's time says AM or PM.
 */
export type TimePlacement = "alone" | "column" | "fact" | "conversation" | "gutter";

/**
 * The placement of every time inside. A component that puts times in a column (`ListRow`,
 * `EventLine`, `ResultRow`), beside a label (`FactGrid`), or beside an author (`MessageRow`,
 * `CommentCard`) sets it around the slot the time goes in, so a page never chooses. A list or a message a page lays out itself sets
 * it once, around that list's time.
 */
export const TimePlace = createContext<TimePlacement>("alone");

/**
 * The day a heading over these times already names, as any moment in it, or null under none.
 * `DayGroup` sets it with the heading it draws; a list with a heading of its own (the audit log's
 * sections) sets it around that day's rows. A time from an earlier day then says the time of day
 * ("4:12 PM") rather than repeating the day, and a date on that day isn't drawn at all.
 */
export const HeadingDay = createContext<number | null>(null);
