import { splitByDay } from "@graffiti/shared/time/time.ts";
import type { DayRun } from "@graffiti/shared/time/time.ts";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { DayGroup } from "@graffiti/ui/DayGroup";
import {
  PlaceholderShape,
  PlaceholderText,
  usePlaceholder,
} from "@graffiti/ui/loading/Placeholder";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { TimePlace } from "@graffiti/ui/timePlace";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Fragment, useState } from "react";
import type { ReactNode } from "react";

import type { ActivityEvent } from "./activity.ts";
import { ActivityLine } from "./ActivityLine.tsx";

import lineClasses from "./ActivityLine.module.css";
import rowClasses from "./ActivityRows.module.css";
import classes from "./YourTeam.module.css";

/** Lists shorter than this read fine from their times alone, with no day labels. */
const DAY_LABELS_FROM = 7;

/**
 * The events' days, each to go under its own label, or null where labels wouldn't help: only a long
 * list whose days hold a few events each has them.
 */
function useDays(events: ReadonlyArray<ActivityEvent>): Array<DayRun<ActivityEvent>> | null {
  const { timeZone } = useTimeClock();
  if (events.length < DAY_LABELS_FROM) {
    return null;
  }
  const days = splitByDay(events, (event) => event.at, timeZone);
  // One day throughout says nothing the times don't, and a label over nearly every row is noise.
  return days.length < 2 || days.length * 2 > events.length ? null : days;
}

/**
 * Activity as a list of lines, the one way the homepage's Activity panel, You, Your team,
 * profiles, team pages, /feed, and emoji history show it: an `ActivityLine` per row, then a day label
 * between days once the list is long enough for them to help. `own` leaves out who on every
 * line, for a list of one person's events; `badge` adds a mark after a line's text, like Only
 * you. Lines take reactions unless `reactions` is false (lists nobody else sees, or events
 * they may not all see). A folded burst's "and 3 more" opens what it holds under it, from
 * anywhere on its line.
 *
 * `placeholder` is how many lines it usually shows: inside a `Placeholder`, with no events yet,
 * it draws that many lines of placeholder, each with its time at the end like a loaded line,
 * and day labels where a list that long has them.
 */
export function ActivityRows({
  events,
  own = false,
  reactions = true,
  badge,
  placeholder = 0,
}: {
  events: ReadonlyArray<ActivityEvent> | undefined;
  own?: boolean;
  reactions?: boolean;
  badge?: (event: ActivityEvent) => ReactNode;
  placeholder?: number;
}) {
  const days = useDays(events ?? []);
  const placeholding = usePlaceholder() && (events === undefined || events.length === 0);
  if (placeholding) {
    return <ActivityRowsPlaceholder count={placeholder} own={own} />;
  }
  if (!events) {
    return null;
  }
  const row = (event: ActivityEvent) => (
    <Row key={event.id} event={event} own={own} reactions={reactions} badge={badge} />
  );
  return (
    <ul className={classes.events}>
      {days
        ? days.map(({ day, at, items }) => (
            <DayGroup key={day ?? "undated"} at={at}>
              {items.map(row)}
            </DayGroup>
          ))
        : events.map(row)}
    </ul>
  );
}

/** One line, and once opened, the lines its burst folded, set in under it. */
function Row({
  event,
  own,
  reactions,
  badge,
}: {
  event: ActivityEvent;
  own: boolean;
  reactions: boolean;
  badge?: ((event: ActivityEvent) => ReactNode) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const folded = event.folded ?? [];
  const foldable = folded.length > 0;
  return (
    <>
      <li
        className={`${classes.eventRow} ${foldable ? rowClasses.foldable : ""}`}
        data-open={(foldable && open) || undefined}
      >
        <ActivityLine
          event={event}
          own={own}
          reactions={reactions}
          fold={badge?.(event)}
          expand={foldable ? { open, onToggle: () => setOpen(!open) } : undefined}
        />
      </li>
      {open &&
        folded.map((inner) => (
          <li key={inner.id} className={`${classes.eventRow} ${rowClasses.folded}`}>
            <ActivityLine event={inner} own={own} reactions={reactions} fold={badge?.(inner)} />
          </li>
        ))}
    </>
  );
}

const PLACEHOLDER_WIDTHS = ["72%", "58%", "66%", "50%"];
/** A placeholder list this long has a day label every few lines, as a loaded one does. */
const PLACEHOLDER_DAY_EVERY = 4;

/**
 * Lines not known yet, laid out as `ActivityLine` lays out a loaded one: a photo (unless `own`),
 * the sentence, and the time at the end.
 */
function ActivityRowsPlaceholder({ count, own }: { count: number; own: boolean }) {
  const days = count >= DAY_LABELS_FROM;
  return (
    <ul className={classes.events} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        // A fixed list of stand-ins, so the index is its identity.
        <Fragment key={index}>
          {days && index % PLACEHOLDER_DAY_EVERY === 0 && (
            <DayDivider>
              <PlaceholderText width={56} />
            </DayDivider>
          )}
          <li className={classes.eventRow}>
            <span className={lineClasses.line}>
              {!own && <PlaceholderShape width={20} />}
              <span className={lineClasses.text}>
                <PlaceholderText width={PLACEHOLDER_WIDTHS[index % PLACEHOLDER_WIDTHS.length]} />
              </span>
              <TimePlace value="column">
                <RelativeTime at={undefined} />
              </TimePlace>
            </span>
          </li>
        </Fragment>
      ))}
    </ul>
  );
}
