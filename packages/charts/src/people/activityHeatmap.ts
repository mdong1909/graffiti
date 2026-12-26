import { numberFormats } from "@graffiti/shared/format/format.js";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { seriesColor } from "@graffiti/shared/theme/color.ts";
import { firstDayOfWeek } from "@graffiti/shared/time/time.ts";
import type { RegionFormats } from "@graffiti/shared/time/time.ts";

import { calendarWeeks } from "../svg/calendar.ts";

/** Where someone's activity comes from: a tool, with its color. */
export type ActivitySource = { id: string; label: string; color: ToolColor };

/** What someone did each day, from `start` to `end` (`YYYY-MM-DD`). Days with nothing are left out. */
export type YearActivity = {
  start: string;
  end: string;
  /** How much they did in one source on one day. A day that several share has one for each. */
  days: ReadonlyArray<{ date: string; source: string; count: number }>;
};

/**
 * How big a day's square may get. Days grow to fill the card, so a year fits a desktop's profile
 * column with no scrolling, but stop at 14px so a wide card doesn't blow them up, and at 8px so a
 * phone scrolls rather than shrinking them past seeing.
 */
const CELL_MIN = 8;
const CELL_MAX = 14;
const CELL_GAP = 2;
/** Room for the weekday labels at the theme's xs size, which run 25px at most ("Wed"). */
const WEEKDAY_WIDTH = 28;

/** The `CalendarHeatmap` sizes that fit `weeks` columns into `width` pixels. */
export function heatmapCells(width: number, weeks: number) {
  const fits = Math.floor((width - WEEKDAY_WIDTH - CELL_GAP) / weeks) - CELL_GAP;
  return {
    cellSize: Math.min(CELL_MAX, Math.max(CELL_MIN, fits)),
    gap: CELL_GAP,
    labelWidth: WEEKDAY_WIDTH,
  };
}

/**
 * Which of the four shades each busy day gets, from 1: quartiles, so one huge day doesn't wash out
 * the rest.
 */
export function activityLevels(totals: ReadonlyArray<number>): Array<number> {
  const sorted = totals.toSorted((a, b) => a - b);
  const at = (fraction: number) => sorted[Math.floor((sorted.length - 1) * fraction)] ?? 0;
  const cuts = [at(0.25), at(0.5), at(0.75)];
  return totals.map((count) => 1 + cuts.filter((cut) => count > cut).length);
}

/**
 * How much of its color each shade shows over the card, faint to full. The faintest still reads
 * as its hue in both schemes, and only the busiest days take the color at full strength.
 */
const SHADE_MIX = [30, 52, 76, 100] as const;

/** A day's fill at its shade (1 to 4): its color laid over the card at that shade's strength. */
export function shadeFill(color: string, shade: number): string {
  const mix = SHADE_MIX[Math.min(SHADE_MIX.length, Math.max(1, shade)) - 1] ?? 100;
  return mix === 100 ? color : `color-mix(in oklab, ${color} ${mix}%, var(--mantine-color-body))`;
}

/** One color for a day that several sources share: each source's color, mixed by how much it did. */
export function blendColors(parts: ReadonlyArray<{ color: string; count: number }>): string {
  let mixed = "";
  let sofar = 0;
  for (const { color, count } of parts) {
    mixed =
      sofar === 0
        ? color
        : `color-mix(in oklab, ${mixed} ${((sofar / (sofar + count)) * 100).toFixed(1)}%, ${color})`;
    sofar += count;
  }
  return mixed;
}

/**
 * A source's color on the graph: the shade charts draw series in, and two shades lighter in dark, so
 * the busiest days are the brightest on the dark card and the quietest still read as their hue.
 */
function sourceColor(color: ToolColor): string {
  const [name, shade] = seriesColor(color).split(".");
  const variable = (step: number) => `var(--mantine-color-${name}-${step})`;
  return `light-dark(${variable(Number(shade))}, ${variable(Number(shade) - 2)})`;
}

/** What one source did on one day, with its color as CSS. */
type ActivityPart = { id: string; label: string; color: string; count: number };

/**
 * A year of activity as `CalendarHeatmap` reads it: each busy day's fill by its date, in its sources'
 * colors blended by count; what each source counted that day, for its tooltip (`["Files 3", "Issues 2"]`);
 * the sources that did anything, for the legend; how many days had anything; and how many week
 * columns the year takes.
 */
export function activityHeatmap(
  { start, end, days }: YearActivity,
  sources: ReadonlyArray<ActivitySource>,
  region: RegionFormats,
) {
  const numbers = numberFormats(region);
  const weekStart = firstDayOfWeek(region);
  const known = sources.map((source) => ({ ...source, color: sourceColor(source.color) }));
  const busy = new Map<string, Array<ActivityPart>>();
  for (const { date, source: id, count } of days) {
    const source = known.find((each) => each.id === id);
    if (source && count > 0 && date >= start && date <= end) {
      busy.set(date, [...(busy.get(date) ?? []), { ...source, count }]);
    }
  }
  const levels = activityLevels(
    [...busy.values()].map((parts) => parts.reduce((sum, { count }) => sum + count, 0)),
  );
  const seen = new Set([...busy.values()].flat().map(({ id }) => id));
  return {
    range: { start, end, firstDayOfWeek: weekStart },
    fills: new Map(
      [...busy].map(([date, parts], index) => [
        date,
        shadeFill(blendColors(parts), levels[index] ?? 1),
      ]),
    ),
    counts: new Map(
      [...busy].map(([date, parts]) => [
        date,
        parts.map(({ label, count }) => `${label} ${numbers.number(count)}`),
      ]),
    ),
    legend: known.filter(({ id }) => seen.has(id)),
    activeDays: busy.size,
    weeks: calendarWeeks(start, end, weekStart).length,
  };
}
