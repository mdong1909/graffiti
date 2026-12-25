import type { ListDateRange } from "@graffiti/shared/listDates.ts";
import {
  MONTH_NAMES,
  calendarDayAt,
  dateText,
  daysIntoWeek,
  firstDayOfWeek,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import { ActionIcon, Group, Text, UnstyledButton } from "@mantine/core";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import classes from "./TimeRangePicker.module.css";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/** How many days an arrow key moves. */
const STEPS = new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["ArrowUp", -7],
  ["ArrowDown", 7],
]);

/** A calendar day as a moment, in UTC, where every day is 24 hours. */
const at = (date: string) => calendarDayAt(date, "UTC") ?? 0;

/**
 * A month to pick days from, all `YYYY-MM-DD`: one click for the first and another for the last, in
 * either order. The arrow keys move between days.
 */
export function DayRangeMonth({
  days,
  oldest,
  today,
  clock,
  autoFocus,
  onPick,
}: {
  /** What's picked now, both ends included. */
  days: ListDateRange | null;
  /** The first day there's anything to show for; days before it are crossed out. */
  oldest: string | null;
  today: string;
  clock: Clock;
  /** Whether the panel it's in opens on its last day picked. */
  autoFocus: boolean;
  onPick: (days: ListDateRange) => void;
}): ReactElement {
  const [shown, setShown] = useState((days?.to ?? today).slice(0, 7));
  const [first, setFirst] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [year = 0, month = 1] = shown.split("-").map(Number);
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dates = Array.from(
    { length: count },
    (_, index) => `${shown}-${String(index + 1).padStart(2, "0")}`,
  );
  const calendar = { ...clock, timeZone: "UTC" };
  const turned = (by: number) =>
    new Date(Date.UTC(year, month - 1 + by, 1)).toISOString().slice(0, 7);
  const starts = first ?? days?.from ?? "";
  const ends = first ?? days?.to ?? "";
  const week = firstDayOfWeek(clock.region);
  const isOff = (date: string) => date > today || (oldest !== null && date < oldest);
  // One day takes Tab, and the arrows move from it.
  const entry = dates.find((date) => date === ends && !isOff(date)) ?? dates.find((d) => !isOff(d));

  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS.get(event.key);
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const from = buttons.findIndex((button) => button.matches(":focus"));
    if (step === undefined || from === -1) {
      return;
    }
    event.preventDefault();
    const next = buttons[from + step];
    if (next && !next.disabled) {
      next.focus();
    }
  };

  return (
    <div>
      <Group justify="space-between" wrap="nowrap" pb={4}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label={fbs("Previous month", "Button over a month of days to pick from")}
          disabled={oldest !== null && shown <= oldest.slice(0, 7)}
          onClick={() => setShown(turned(-1))}
        >
          <CaretLeftIcon size={14} />
        </ActionIcon>
        <Text fz="sm" fw={600} aria-live="polite">
          {MONTH_NAMES[month - 1]} {year}
        </Text>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label={fbs("Next month", "Button over a month of days to pick from")}
          disabled={shown >= today.slice(0, 7)}
          onClick={() => setShown(turned(1))}
        >
          <CaretRightIcon size={14} />
        </ActionIcon>
      </Group>
      <div ref={grid} className={classes.month} onKeyDown={onKeyDown}>
        {WEEKDAYS.map((_, index) => {
          const day = WEEKDAYS[(index + week) % 7];
          return (
            <span key={day} className={classes.weekday} aria-hidden>
              {day}
            </span>
          );
        })}
        {dates.map((date, index) => (
          <UnstyledButton
            key={date}
            className={classes.day}
            style={
              index === 0 ? { gridColumnStart: daysIntoWeek(at(date), calendar) + 1 } : undefined
            }
            tabIndex={date === entry ? 0 : -1}
            data-autofocus={(autoFocus && date === entry) || undefined}
            disabled={isOff(date)}
            data-gone={(oldest !== null && date < oldest) || undefined}
            data-in={(date >= starts && date <= ends) || undefined}
            data-first={date === starts || undefined}
            data-last={date === ends || undefined}
            aria-label={dateText(at(date), calendar)}
            aria-pressed={date >= starts && date <= ends}
            onClick={() => {
              if (first === null) {
                setFirst(date);
              } else {
                setFirst(null);
                onPick(first < date ? { from: first, to: date } : { from: date, to: first });
              }
            }}
          >
            {index + 1}
          </UnstyledButton>
        ))}
      </div>
    </div>
  );
}
