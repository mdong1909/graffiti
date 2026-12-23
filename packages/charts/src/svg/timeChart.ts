import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import {
  dateText,
  timeOfDayLabel,
  timeRangeLabel,
  weekdayLabel,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";

import { valueExtent } from "../scale.ts";

/** A series as a page hands it over: an id, its words, a registry color, and a count per slot. */
export type TimeChartSeries = {
  id: string;
  label: string;
  /** A palette color, drawn at its series shade, or any CSS color (an account's own). */
  color: ToolColor | "gray" | (string & {});
  values: ReadonlyArray<number>;
};

/**
 * A moment marked on the chart. Gray (the default) draws a dashed line; a palette color draws a
 * solid one in that color, to match the same moment drawn elsewhere on the page.
 */
export type TimeChartMarker = { at: number; label: string; color?: ToolColor | "gray" };

/** Slot indexes, inclusive, oldest first. */
export type TimeChartSelection = { from: number; to: number };

const DAY_MS = 24 * 60 * 60_000;

/** What a slot is called: `name` in the tooltip, and `tick` on the axis, where it starts. */
export interface TimeChartSlotLabel {
  name: string;
  tick: string;
}

/**
 * How slots are named, in the reader's clock: the clock range ("2:00–2:30 PM"), with the weekday
 * first when the window spans more than a day and a slot ("Sat 2–4 PM"), or the date for slots a
 * day or longer ("Dec 9"), taken from the slot's middle so a day that starts an hour off after a
 * daylight saving change keeps its date. The axis shows where each starts ("Sat 2:00 PM").
 */
export function slotNamer(step: number, span: number, clock: Clock) {
  return (start: number): TimeChartSlotLabel => {
    if (step >= DAY_MS) {
      const day = dateText(start + step / 2, clock);
      return { name: day, tick: day };
    }
    // A day of slots starts partway into its first, so one slot more still reads as a day.
    const day = span - step > DAY_MS ? `${weekdayLabel(start, clock)} ` : "";
    return {
      name: day + timeRangeLabel(start, start + step, clock),
      tick: day + timeOfDayLabel(start, clock),
    };
  };
}

/** A series' total over the window, as the legend shows it beside its name. */
export function seriesTotal(series: Pick<TimeChartSeries, "values">): number {
  return series.values.reduce((sum, value) => sum + value, 0);
}

/** How tall each slot's stack stands: every series' count there, added up. */
export function stackTotals(series: ReadonlyArray<TimeChartSeries>): Array<number> {
  const slots = Math.max(0, valueExtent(series, (each) => each.values.length)[1]);
  return Array.from({ length: slots }, (_, index) =>
    series.reduce((sum, each) => sum + (each.values[index] ?? 0), 0),
  );
}

/**
 * What a finished drag selects: the slots it crossed, oldest first. Ending a drag (or a click) on
 * exactly the current selection clears it instead.
 */
export function settleSelection(
  drag: TimeChartSelection,
  current: TimeChartSelection | null | undefined,
): TimeChartSelection | null {
  const next = { from: Math.min(drag.from, drag.to), to: Math.max(drag.from, drag.to) };
  return current && current.from === next.from && current.to === next.to ? null : next;
}

/** The slot each marker falls in, leaving out markers outside the window. */
export function markerSlots(
  markers: ReadonlyArray<TimeChartMarker>,
  from: number,
  step: number,
  slots: number,
): Array<{ slot: number; label: string; color: ToolColor | "gray" }> {
  return markers.flatMap((marker) => {
    const slot = Math.floor((marker.at - from) / step);
    return slot >= 0 && slot < slots
      ? [{ slot, label: marker.label, color: marker.color ?? "gray" }]
      : [];
  });
}

/** A box inside the chart, in pixels from its top left. */
export type TimeChartPlotBox = { left: number; top: number; right: number; bottom: number };

/** Room left of the plot for the counts, and under it for the times. */
const Y_AXIS_WIDTH = 32;
const X_AXIS_HEIGHT = 30;

/**
 * Where the columns go inside a chart `width` by `height`: right of the counts and above the
 * times, with room on top for a marker's name when there are markers, and a little at the right
 * so the last time's label has somewhere to sit.
 */
export function plotBox(width: number, height: number, withMarkers: boolean): TimeChartPlotBox {
  return {
    left: Y_AXIS_WIDTH,
    top: withMarkers ? 20 : 4,
    right: width - 8,
    bottom: height - X_AXIS_HEIGHT,
  };
}

/**
 * Where a label `labelWidth` wide is centered so it's over (or under) `at` and still inside a chart
 * `width` wide: moved in at either edge, never past it.
 */
export function labelCenter(at: number, labelWidth: number, width: number): number {
  const half = labelWidth / 2;
  return Math.min(width - half, Math.max(half, at));
}

/** How far the tooltip sits from the slot it's about. */
