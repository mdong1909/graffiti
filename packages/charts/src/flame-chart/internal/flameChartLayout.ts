import { stripes } from "../../core/internal/draw.ts";
import type { ChartColor } from "../../core/paint.ts";
import type { ChartCustom, ChartMark, ChartRect } from "../../core/scene.ts";
import type { ChartInterval } from "../../internal/scale.ts";
import { stackBands } from "../../internal/stack.ts";
import type { FramePaint, IndexedFrame, ProfileIndex } from "../profile.ts";
import { FRAME_BAR, FRAME_GAP, FRAME_ROW, frameBars } from "./frameBars.ts";
import type { ProfileActivity } from "./tracks.ts";

/**
 * The level of detail for a view: how many times the view has halved from the whole profile. The
 * flame chart lays out again only when this changes, never on every zoom step.
 */
export function flameDetail(view: ChartInterval, full: ChartInterval): number {
  const ratio = (full[1] - full[0]) / Math.max(view[1] - view[0], Number.EPSILON);
  return Math.max(0, Math.floor(Math.log2(ratio)));
}

/**
 * The narrowest frame, in milliseconds, that draws on its own at a level of detail: a pixel at
 * the deepest zoom the level covers, so merged runs never grow past one pixel.
 */
export function mergeBelow(level: number, full: ChartInterval, width: number): number {
  return (full[1] - full[0]) / 2 ** (level + 1) / Math.max(1, width);
}

export interface FlameChartLayout {
  readonly index: ProfileIndex;
  /** Frames narrower than this many milliseconds merge with neighbors of the same paint. */
  readonly mergeBelow: number;
  readonly rootBelow: boolean;
  readonly paint: (frame: IndexedFrame) => FramePaint;
  /** A function whose frames stay bright while the rest fade. */
  readonly highlight: string | null;
}

/** How faint a frame is beside a highlighted function's. */
const DIMMED = 0.3;

/**
 * The flame chart's marks in data space: x in milliseconds, y in pixels from the top, with the
 * frames too thin to see merged (`frameBars`).
 */
export function flameChartMarks(layout: FlameChartLayout): Array<ChartRect<IndexedFrame>> {
  const { index, rootBelow, highlight } = layout;
  const height = index.rows.length * FRAME_ROW;
  return frameBars(
    index.rows.flatMap((row, depth) => {
      const y = (rootBelow ? height - (depth + 1) * FRAME_ROW : depth * FRAME_ROW) + FRAME_GAP;
      return row.map((datum) => ({
        id: String(datum.index),
        datum,
        from: datum.frame.start,
        to: datum.frame.end,
        y,
        name: datum.frame.fn,
        paint: layout.paint(datum),
        opacity: highlight !== null && datum.frame.fn !== highlight ? DIMMED : 1,
      }));
    }),
    layout.mergeBelow,
  );
}

/** The size of the red corner a long task's frame gets, in pixels. */
const LONG_TASK_CORNER = 7;

/**
 * A mark over each long task's frame, drawn as a browser's performance panel draws one: its time
 * past `threshold` striped red, and a red corner at its end. They're on top and never fade, and
 * have no id, so pointing still finds the frame under them.
 */
export function longTaskMarks(
  tasks: ReadonlyArray<IndexedFrame>,
  threshold: number,
  rootBelow: boolean,
  height: number,
): Array<ChartCustom<IndexedFrame>> {
  const y = (rootBelow ? height - FRAME_ROW : 0) + FRAME_GAP;
  return tasks.map(({ frame }) => {
    const over = frame.start + threshold;
    return {
      kind: "custom",
      layer: "front",
      fades: false,
      box: { x: over, y, w: frame.end - over, h: FRAME_BAR },
      draw(ctx, transform, theme) {
        const x0 = transform.x(over);
        const x1 = transform.x(frame.end);
        const top = transform.y(y);
        const bottom = transform.y(y + FRAME_BAR);
        if (x1 < 0 || x0 > transform.width) {
          return;
        }
        const red = theme.paint("error");
        ctx.strokeStyle = red;
        stripes(ctx, { x: x0, y: top, w: x1 - x0, h: bottom - top }, { every: 4, alpha: 0.55 });
        const corner = Math.min(LONG_TASK_CORNER, x1 - transform.x(frame.start));
        ctx.fillStyle = red;
        ctx.beginPath();
        ctx.moveTo(x1 - corner, top);
        ctx.lineTo(x1, top);
        ctx.lineTo(x1, top + corner);
        ctx.closePath();
        ctx.fill();
      },
    };
  });
}

/** A long task in the overview: the thread it ran on, and its frame. */
export interface OverviewTask {
  readonly track: string;
  readonly frame: IndexedFrame;
}

/** The overview's height in pixels, the strip of long tasks along its top included. */
export const OVERVIEW_HEIGHT = 56;
const TASK_STRIP = 6;

/** The overview's marks, and the top of its y axis, leaving room for the strip of long tasks. */
export interface OverviewLayout {
  readonly marks: ReadonlyArray<ChartMark<OverviewTask>>;
  readonly top: number;
}

/**
 * The overview's marks: how busy the threads were over time, stacked by package in the packages'
 * colors (gray for the rest), under a strip marking each long task in red. Values are threads
 * busy, so y runs from 0 to the busiest bucket, with room above it for the strip.
 */
export function overviewMarks(
  activity: ProfileActivity,
  colors: ReadonlyMap<string, ChartColor>,
  tasks: ReadonlyArray<OverviewTask>,
): OverviewLayout {
  const order = [...colors.keys(), "other"].filter((pack) => activity.byPackage.has(pack));
  const bands = stackBands(
    order.map((pack) => ({ id: pack, values: activity.byPackage.get(pack) ?? [] })),
    "stacked",
  );
  // Each bucket is a step, flat across its width, as a performance panel's CPU chart draws.
  const steps = (values: ReadonlyArray<number>) =>
    values.flatMap((value, at) => {
      const from = activity.from + at * activity.step;
      return [[from, value] as const, [from + activity.step, value] as const];
    });
  const marks = [...bands].map(([pack, band]): ChartMark<OverviewTask> => ({
    kind: "path",
    points: steps(band.map(([, top]) => top)),
    close: { along: steps(band.map(([bottom]) => bottom)) },
    fill: { color: colors.get(pack) ?? "gray" },
    opacity: 0.75,
    fades: false,
  }));
  const last = order.at(-1);
  const busiest = ((last && bands.get(last)) || []).reduce(
    (most, [, top]) => Math.max(most, top),
    0,
  );
  const plot = Math.max(1, busiest);
  // The strip takes the top pixels of the plot, whatever its height.
  const top = plot * (OVERVIEW_HEIGHT / (OVERVIEW_HEIGHT - TASK_STRIP - 2));
  for (const task of tasks) {
    marks.push({
      kind: "rect",
      id: `${task.track}:${task.frame.index}`,
      datum: task,
      x: task.frame.frame.start,
      w: task.frame.frame.end - task.frame.frame.start,
      y: top - (top - plot) * 0.85,
      h: (top - plot) * 0.85,
      radius: 2,
      minWidth: 3,
      fill: "error",
    });
  }
  return { marks, top };
}
