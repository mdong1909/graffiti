import "@graffiti/ui/theme/chart-colors.css";
import { MONTH_NAMES } from "@graffiti/shared/time/time.ts";
import { Tooltip, VisuallyHidden } from "@mantine/core";
import { useMemo, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import { calendarMonths, calendarWeeks, stepCalendarDay } from "./calendar.ts";

import focus from "../chartFocus.module.css";
import classes from "./CalendarHeatmap.module.css";

/** Every other weekday is named, from Sunday, so the column stays readable at a small size. */
const WEEKDAYS = ["Sun", "Mon", "", "Wed", "", "Fri", ""];
/** Room over the grid for the months' names. */
const MONTHS_HEIGHT = 14;

export type CalendarHeatmapProps = {
  /** What the days are, for screen readers: "Pull requests and reviews each day". */
  label: string;
  /** The first day drawn, `YYYY-MM-DD`. */
  start: string;
  /** The last day drawn, `YYYY-MM-DD`: nothing after it, though its week runs on. */
  end: string;
  /** The day each column starts on, 0 for Sunday: the reader's (`firstDayOfWeek` from `@graffiti/shared/time/time.ts`). */
  firstDayOfWeek?: number | undefined;
  /**
   * A day's color, or undefined for a day with nothing, drawn gray: `paintCss({ heat })` for how
   * much happened, the charts' heat scale.
   */
  fill: (date: string) => string | undefined;
  /** What a day's tooltip says. Without it, days have none. */
  tooltip?: ((date: string) => ReactNode) | undefined;
  /** How big each day's square is, in pixels. */
  cellSize?: number | undefined;
  /** The space between days, in pixels. */
  gap?: number | undefined;
  /** Room left of the grid for the weekdays' names, in pixels. */
  labelWidth?: number | undefined;
};

/**
 * Days as small squares, a column per week and a row per weekday, colored by `fill`, with the
 * months named over the columns they start (when they span three weeks or more) and every other
 * weekday down the left. Hovering a day shows its `tooltip`, which follows the pointer; with one,
 * the calendar is a tab stop whose arrow keys move between days, showing and reading each one's.
 */
export function CalendarHeatmap({
  label,
  start,
  end,
  firstDayOfWeek = 0,
  fill,
  tooltip,
  cellSize = 10,
  gap = 2,
  labelWidth = 28,
}: CalendarHeatmapProps) {
  const weeks = useMemo(
    () => calendarWeeks(start, end, firstDayOfWeek),
    [start, end, firstDayOfWeek],
  );
  const months = useMemo(() => calendarMonths(weeks), [weeks]);
  const [hovered, setHovered] = useState<string | null>(null);
  // The day the keys are on, while the calendar has focus.
  const [focused, setFocused] = useState<string | null>(null);
  const pitch = cellSize + gap;
  const gridWidth = pitch * weeks.length + gap;
  const gridHeight = pitch * 7 + gap;
  const pointed = tooltip && hovered !== null ? tooltip(hovered) : null;
  const said = tooltip && focused !== null ? tooltip(focused) : null;
  const weekdays = [...WEEKDAYS.slice(firstDayOfWeek), ...WEEKDAYS.slice(0, firstDayOfWeek)];
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = focused === null ? null : stepCalendarDay(weeks, focused, event.key);
    if (next !== null) {
      event.preventDefault();
      setFocused(next);
    }
  };
  const days = (
    <svg
      className={classes.calendar}
      width={gridWidth + labelWidth}
      height={gridHeight + MONTHS_HEIGHT}
      aria-hidden={tooltip ? true : undefined}
    >
      <Tooltip.Floating label={pointed} disabled={!pointed} position="top">
        <g transform={`translate(${labelWidth}, ${MONTHS_HEIGHT})`}>
          {tooltip && <rect fill="transparent" width={gridWidth} height={gridHeight} />}
          {weeks.map((week, column) => (
            // A column's place is its identity: weeks never reorder.
            <g key={column} transform={`translate(${column * pitch}, 0)`}>
              {week.map((date, row) => {
                if (date === null) {
                  return null;
                }
                const color = fill(date);
                const day = (
                  <rect
                    key={date}
                    className={classes.day}
                    x={gap}
                    y={row * pitch + gap}
                    width={cellSize}
                    height={cellSize}
                    rx={2}
                    fill={color}
                    data-empty={color === undefined || undefined}
                    data-focused={date === focused || undefined}
                    onPointerEnter={tooltip ? () => setHovered(date) : undefined}
                  />
                );
                return date === focused ? (
                  <Tooltip key={date} label={said} opened position="top">
                    {day}
                  </Tooltip>
                ) : (
                  day
                );
              })}
            </g>
          ))}
        </g>
      </Tooltip.Floating>
      {weekdays.map((name, row) => (
        // A fixed list of seven, so the row is its identity.
        <text key={row} className={classes.label} x={0} y={(row + 1) * pitch - gap + MONTHS_HEIGHT}>
          {name}
        </text>
      ))}
      {months.map(
        (month) =>
          month.weeks >= 3 && (
            <text
              key={month.column}
              className={classes.label}
              x={month.column * pitch + gap + labelWidth}
              y={MONTHS_HEIGHT - 4}
            >
              {(MONTH_NAMES[month.month] ?? "").slice(0, 3)}
            </text>
          ),
      )}
    </svg>
  );
  if (!tooltip) {
    return (
      <div className={classes.calendar} role="img" aria-label={label}>
        {days}
      </div>
    );
  }
  return (
    <div
      className={`${classes.calendar} ${focus.ring}`}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Use the arrow keys to read each day.`}
      onFocus={() => setFocused((current) => current ?? end)}
      onBlur={() => setFocused(null)}
      onKeyDown={step}
    >
      {days}
      <VisuallyHidden aria-live="polite">{said}</VisuallyHidden>
    </div>
  );
}
