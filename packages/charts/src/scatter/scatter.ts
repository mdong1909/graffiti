import { logSpace, roundTop } from "../core/axes.ts";
import type { ChartColor, ChartPaint } from "../core/paint.ts";
import type { ChartBox, ChartMark } from "../core/scene.ts";
import type { ChartInterval } from "../internal/scale.ts";
import { scatterInRegion } from "./internal/scatterLayout.ts";

/** One thing that took time: a request, a command, a job. */
export interface ScatterEvent {
  readonly id: string;
  /** What it was, heading its tooltip: a route, a command. */
  readonly name: string;
  /** When it started, on the wall clock. */
  readonly at: number;
  /** How long it took, in milliseconds. */
  readonly ms: number;
  /** How big its response or output was, in bytes, for plotting against size. */
  readonly bytes?: number | undefined;
  readonly failed?: boolean | undefined;
}

/** One color in a Color by option: a route, a service. */
export interface ScatterGroup {
  readonly id: string;
  readonly label: string;
  readonly color: ChartColor;
}

/** One measure a dot is placed by, for plotting two against each other: a metric of a sample. */
export interface ScatterMeasure<D> {
  /** Its name, in a tooltip and on screen readers: "p99 latency". */
  readonly label: string;
  readonly value: (event: D) => number;
  readonly format: (value: number) => string;
}

/** Two measures against each other, in place of duration against time or size. */
export interface ScatterPlot<D> {
  readonly x: ScatterMeasure<D>;
  readonly y: ScatterMeasure<D>;
}

/** What the x axis reads: when each ran, or how big its response was. */
export type ScatterAxis = "time" | "size";

/** Everything the layout reads besides the events. */
export interface ScatterLayoutOptions<D extends ScatterEvent> {
  readonly axis: ScatterAxis;
  readonly scale: "log" | "linear";
  /** The top of the linear scale; slower events sit on it. */
  readonly linearMax: number;
  /** Each event's group under the current Color by, and the groups' colors. */
  readonly groupOf: (event: D) => string;
  readonly colors: ReadonlyMap<string, ChartPaint>;
  /** Whether failures are their own color already, as when coloring by status. */
  readonly byStatus: boolean;
  readonly hidden: ReadonlySet<string>;
  /** Two measures placing each dot, in place of the axis and scale. */
  readonly plot?: ScatterPlot<D> | undefined;
}

type ScatterPlacing<D extends ScatterEvent> = Pick<
  ScatterLayoutOptions<D>,
  "axis" | "scale" | "linearMax" | "plot"
>;

/** An event's place in data space: its two measures, or its x and y on the axis and scale. */
export function scatterPoint<D extends ScatterEvent>(
  event: D,
  options: ScatterPlacing<D>,
): readonly [number, number] {
  return options.plot
    ? [options.plot.x.value(event), options.plot.y.value(event)]
    : [scatterX(event, options.axis), scatterY(event, options.scale, options.linearMax)];
}

/** An event's x in data space: its time, or the log of its size. */
export function scatterX(event: ScatterEvent, axis: ScatterAxis): number {
  return axis === "time" ? event.at : logSpace(Math.max(1, event.bytes ?? 1));
}

/** An event's y in data space: the log of its duration, or the duration up to the linear top. */
export function scatterY(event: ScatterEvent, scale: "log" | "linear", linearMax: number): number {
  return scale === "log" ? logSpace(Math.max(1, event.ms)) : Math.min(event.ms, linearMax);
}

/** The visible events inside the region. */
export function eventsInRegion<D extends ScatterEvent>(
  events: ReadonlyArray<D>,
  region: ChartBox,
  options: ScatterPlacing<D> & Pick<ScatterLayoutOptions<D>, "groupOf" | "hidden">,
): Array<D> {
  return events.filter(
    (event) =>
      !options.hidden.has(options.groupOf(event)) &&
      scatterInRegion(region, ...scatterPoint(event, options)),
  );
}

const FAILED: ChartPaint = "error";
const GRAY: ChartPaint = { color: "gray" };

/** A dot's paint: failures in red unless coloring by status already says so. */
export function dotPaint<D extends ScatterEvent>(
  event: D,
  options: Pick<ScatterLayoutOptions<D>, "groupOf" | "colors" | "byStatus">,
): ChartPaint {
  if (event.failed && !options.byStatus) {
    return FAILED;
  }
  return options.colors.get(options.groupOf(event)) ?? GRAY;
}

/**
 * One dot per shown event. Failures draw a little larger, so they stand out even when colored by
 * route.
 */
export function scatterLayout<D extends ScatterEvent>(
  events: ReadonlyArray<D>,
  options: ScatterLayoutOptions<D>,
): Array<ChartMark<D>> {
  const marks: Array<ChartMark<D>> = [];
  for (const event of events) {
    if (options.hidden.has(options.groupOf(event))) {
      continue;
    }
    const [x, y] = scatterPoint(event, options);
    marks.push({
      kind: "point",
      id: event.id,
      datum: event,
      x,
      y,
      r: event.failed && !options.byStatus ? 3 : 2.4,
      fill: dotPaint(event, options),
      opacity: 0.72,
    });
  }
  return marks;
}

/** The powers of ten around some values, in log space: [1, 4] for 12 ms to 9.4 s. */
export function logDomain(values: ReadonlyArray<number>): ChartInterval {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  if (!Number.isFinite(low)) {
    return [0, 1];
  }
  const from = Math.floor(logSpace(Math.max(1, low)));
  const to = Math.ceil(logSpace(Math.max(1, high)));
  return [from, Math.max(from + 1, to)];
}

/** The top of a linear duration scale: the 99th percentile, rounded up, so one outlier can't flatten the rest. */
export function linearTop(durations: ReadonlyArray<number>): number {
  if (durations.length === 0) {
    return 1000;
  }
  const sorted = [...durations].sort((a, b) => a - b);
  return roundTop(sorted[Math.floor((sorted.length - 1) * 0.99)] ?? 1000);
}
