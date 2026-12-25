/// <reference types="fbtee/ReactTypes.d.ts" />
import {
  deadlinePresets,
  fortnightOf,
  isInWorkingHours,
  momentOn,
} from "@graffiti/shared/schedules/deadline.ts";
import {
  calendarDayAt,
  clockLabel,
  dayLabel,
  dayNumber,
  fullDayLabel,
  timeOfDayLabel,
  wallClock,
  weekdayLabel,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import { Button, Group, Stack, TextInput, UnstyledButton } from "@mantine/core";
import { fbs } from "fbtee";
import { useState } from "react";
import type { ReactNode } from "react";

import { TimeOfDayIcon } from "../people/TimeOfDayIcon.tsx";
import { useNow, useTimeClock } from "../TimeProvider.tsx";

import classes from "./DeadlinePicker.module.css";

/** "End of day, 6:00 PM", "Tomorrow, 10:00 AM", "Friday, 5:00 PM". */
function presetLabel(at: number, now: number, clock: Clock): string {
  const { time } = wallClock(at, clock.timeZone);
  const days = dayNumber(at, clock.timeZone) - dayNumber(now, clock.timeZone);
  const day =
    days === 0 && time === "18:00"
      ? fbs("End of day", "The end of today, before its time, as something is to be done by then")
      : days < 2
        ? dayLabel(at, now, clock)
        : weekdayLabel(at, clock, "long");
  return `${day}, ${timeOfDayLabel(at, clock)}`;
}

/**
 * Picks when something has to be done by, in the reader's own time zone: the usual times to pick with
 * a click, two weeks of days, and any other time typed. Under it, `children` say when that is for each
 * person it's asked of (`DeadlinePerson`), since the end of one's day is the middle of another's night.
 */
export function DeadlinePicker({
  label,
  value,
  onChange,
  children,
}: {
  /** What happens then: "Closes". Read out for the group. */
  label: string;
  /** Milliseconds since the epoch. Start from the last of `deadlinePresets`. */
  value: number;
  onChange: (at: number) => void;
  children?: ReactNode | undefined;
}) {
  const now = useNow();
  const clock = useTimeClock();
  const [isTyping, setTyping] = useState(false);
  if (now === null) {
    return null;
  }
  const presets = deadlinePresets(now, clock.timeZone);
  const today = wallClock(now, clock.timeZone).date;
  const picked = wallClock(value, clock.timeZone);
  const days = fortnightOf(value, now, clock);
  const isOther = isTyping || !presets.includes(value);
  return (
    <Stack gap={12} role="group" aria-label={label}>
      <Group gap={6}>
        {presets.map((at) => (
          <Button
            key={at}
            size="compact-xs"
            variant={!isOther && at === value ? "filled" : "default"}
            aria-pressed={!isOther && at === value}
            onClick={() => {
              setTyping(false);
              onChange(at);
            }}
          >
            {presetLabel(at, now, clock)}
          </Button>
        ))}
        <Button
          size="compact-xs"
          variant="subtle"
          color="gray"
          aria-expanded={isOther}
          onClick={() => setTyping(true)}
        >
          <fbt desc="Button beside a few times to pick from, which opens a field for any other">
            Pick a time…
          </fbt>
        </Button>
      </Group>
      <div className={classes.weeks}>
        {days.slice(0, 7).map((day) => (
          <span key={day} className={classes.weekday} aria-hidden>
            {weekdayLabel(calendarDayAt(day, clock.timeZone) ?? 0, clock).slice(0, 2)}
          </span>
        ))}
        {days.map((day) => {
          const at = momentOn(day, picked.time, clock.timeZone);
          return (
            <UnstyledButton
              key={day}
              className={classes.day}
              disabled={day < today}
              aria-pressed={day === picked.date}
              aria-label={fullDayLabel(at, clock)}
              data-today={day === today || undefined}
              onClick={() => onChange(at)}
            >
              {Number(day.slice(8))}
            </UnstyledButton>
          );
        })}
      </div>
      {isOther ? (
        <TextInput
          size="xs"
          w={200}
          type="datetime-local"
          aria-label={fbs("Date and time", "Label of the field for any date and time")}
          value={`${picked.date}T${picked.time}`}
          onChange={(event) => {
            const [date, time] = event.currentTarget.value.split("T");
            // A browser gives nothing while part of it is empty.
            if (date && time) {
              onChange(momentOn(date, time, clock.timeZone));
            }
          }}
        />
      ) : null}
      {children ? <Stack gap={6}>{children}</Stack> : null}
    </Stack>
  );
}

/**
 * Someone a deadline is for, under `DeadlinePicker`: where they are, and when it is there, which stands
 * out when that's outside their working hours. Without a `timeZone`, only who they are.
 */
export function DeadlinePerson({
  at,
  face,
  name,
  place,
  timeZone,
}: {
  at: number;
  /** Their face, drawn at 18px. */
  face: ReactNode;
  name: string;
  /** Where they are, short: "Berlin". */
  place?: string | null | undefined;
  /** IANA: "Europe/Berlin". */
  timeZone: string | null;
}) {
  const now = useNow();
  const { region } = useTimeClock();
  const isLate = timeZone !== null && !isInWorkingHours(at, timeZone);
  return (
    <div className={classes.person}>
      {face}
      <span className={classes.name}>{place ? `${name}, ${place}` : name}</span>
      {timeZone === null || now === null ? null : (
        <>
          <span className={classes.local} data-late={isLate || undefined}>
            {isLate
              ? clockLabel(at, now, { timeZone, region })
              : fbs(
                  "During working hours",
                  "Beside someone a deadline is for: it falls in their working hours, where they are",
                )}
          </span>
          {isLate ? <TimeOfDayIcon iana={timeZone} at={at} size={14} /> : null}
        </>
      )}
    </div>
  );
}
