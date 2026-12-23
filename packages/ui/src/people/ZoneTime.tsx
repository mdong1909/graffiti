/// <reference types="fbtee/ReactTypes.d.ts" />

import { differenceFromViewer } from "@graffiti/shared/people/timeZone.ts";
import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { exactLabel, timeOfDayLabel, timeZoneId } from "@graffiti/shared/time/time.ts";
import { Tooltip, UnstyledButton } from "@mantine/core";

import { Badge } from "../Badge.tsx";
import { FactDetail } from "../FactDetail.tsx";
import { PlaceholderText } from "../loading/Placeholder.tsx";
import { useNow, useTimeClock } from "../TimeProvider.tsx";

import classes from "./ZoneTime.module.css";

/**
 * The time in someone's zone, ended by a badge (or, among a page's facts, a `FactDetail`) saying how far ahead or behind the reader it is
 * ("4:00 PM [11h 30m ahead]", or "Your time" on the reader's own clock). The badge stays on the
 * time's line at any width. The zone's name and offset are in the time's tip with the exact time,
 * since whatever draws it says where they are (a place line, a zone's row). A zone the browser
 * can't resolve, or a time not known yet, is the zone's name alone. Inside a `Placeholder`, a
 * `timeZone` of `undefined` (not known yet) is a bar as tall as the time.
 *
 * ```tsx
 * <ZoneTime timeZone={parseWorkdayTimeZone(person.timeZone)} />
 * ```
 */
export function ZoneTime({
  timeZone,
  at,
  size = "sm",
  compare = "badge",
  onCompare,
}: {
  timeZone: TimeZone | undefined;
  /** The moment to tell, now by default, such as one picked on a timeline. */
  at?: number | undefined;
  /** `sm` takes the line's size, as a person's place does; `lg` is a time zone row's clock. */
  size?: "sm" | "lg" | undefined;
  /**
   * How it says how far off the reader's time it is: a badge, or a quiet detail among a page's
   * facts, or `own`, the same detail always saying Your time. `false` leaves it out, where a
   * comparison with the reader says nothing.
   */
  compare?: "badge" | "detail" | "own" | false | undefined;
  /** Makes the time a button, such as one opening a converter between their time and yours. */
  onCompare?: (() => void) | undefined;
}) {
  const now = useNow();
  const reader = useTimeClock();
  const when = at ?? now;
  if (!timeZone) {
    return (
      <span className={classes.zoneTime} data-size={size}>
        <span className={classes.time}>
          <PlaceholderText width="8ch" />
        </span>
      </span>
    );
  }
  const { iana, name, offset } = timeZone;
  if (when === null || !iana || timeZoneId(iana) === null) {
    return <span>{name}</span>;
  }
  const clock = { ...reader, timeZone: iana };
  const difference = compare === "own" ? null : differenceFromViewer(iana, when, reader.timeZone);
  const time = (
    <time className={classes.time} dateTime={new Date(when).toISOString()}>
      {timeOfDayLabel(when, clock)}
    </time>
  );
  const away = difference ?? (
    <fbt desc="Badge after a time in a zone at the reader's own offset">Your time</fbt>
  );
  const tip = (
    <>
      {offset ? `${name} (${offset})` : name}
      <br />
      {exactLabel(when, clock)}
    </>
  );
  return (
    <span
      className={classes.zoneTime}
      data-size={size}
      data-compare={(compare === "own" ? "detail" : compare) || undefined}
    >
      <Tooltip label={tip} openDelay={300} events={{ hover: true, focus: true, touch: false }}>
        {onCompare ? (
          <UnstyledButton
            component="span"
            role="button"
            tabIndex={0}
            className={classes.compare}
            onClick={(event) => {
              // Rows and cards around a time are often links; the time opens its own dialog.
              event.preventDefault();
              event.stopPropagation();
              onCompare();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onCompare();
              }
            }}
          >
            {time}
          </UnstyledButton>
        ) : (
          time
        )}
      </Tooltip>
      {compare === "badge" && (
        <Badge size="xs" className={classes.difference}>
          {away}
        </Badge>
      )}
      {(compare === "detail" || compare === "own") && <FactDetail>{away}</FactDetail>}
    </span>
  );
}
