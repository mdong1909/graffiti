import type { ChartAxisSpec } from "../core/axes.ts";
import { formatElapsed } from "../core/format.ts";
import type { ChartTransform } from "../core/internal/transform.ts";
import type { LinkedThing } from "../core/link.tsx";
import { chartSeriesColor } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartBox } from "../core/scene.ts";
import type { BoxSummary } from "./stats.ts";

/**
 * One group's sample, for the distribution charts: a route's request durations in a release, an
 * hour's, a region's. Its `id` is what linked charts match, so a route shown in a box plot and a
 * CDF on the same page lights in both.
 */
export interface DistributionGroup {
  readonly id: string;
  readonly label: string;
  readonly values: ReadonlyArray<number>;
  /** The chart's series colors in order when left out. */
  readonly color?: ChartColor | undefined;
  /** The same group's sample from before (the previous release, last week), for a split violin. */
  readonly before?: ReadonlyArray<number> | undefined;
}

/** How a distribution chart places values: evenly, or by powers of ten for durations. */
export type DistributionScale = "linear" | "log";

/** The value axis on either scale, read as durations unless the chart says how its values read. */
export function valueAxisSpec(
  scale: DistributionScale,
  format: ((value: number) => string) | undefined = formatElapsed,
  ticks?: ReadonlyArray<number>,
): ChartAxisSpec {
  return scale === "log" ? { type: "log", format, ticks } : { type: "linear", format };
}

/** A group's color: its own, or the chart's series colors in order. */
export function groupColor(group: DistributionGroup, index: number): ChartColor {
  return group.color ?? chartSeriesColor(index);
}

/** What a group is to the charts linked with it. */
export function groupLink(group: DistributionGroup, refs?: ReadonlyArray<string>): LinkedThing {
  return { kind: "cell", id: group.id, label: group.label, refs };
}

/** Whether something another chart points at is this group. */
export function linksToGroup(thing: LinkedThing | null, id: string): boolean {
  return thing !== null && (thing.id === id || thing.refs?.includes(id) === true);
}

/** Which way the groups run: down the side as rows, or along the bottom as columns. */
export type GroupOrientation = "horizontal" | "vertical";

/**
 * Where a point goes, given its place along the groups (`g`, group i spanning i to i + 1) and its
 * value in the scale's space (`v`): in data space, and in pixels through a transform.
 */
export interface GroupPlacement {
  readonly horizontal: boolean;
  x(g: number, v: number): number;
  y(g: number, v: number): number;
  /** A point's pixels. */
  at(t: ChartTransform, g: number, v: number): readonly [number, number];
  /** Pixels per group across the group axis. */
  band(t: ChartTransform): number;
  /** A box in data space from g0 to g1 along the groups and v0 to v1 along the values. */
  box(g0: number, g1: number, v0: number, v1: number): ChartBox;
  /** A box in pixels centered on `g`, `thickness` pixels across, from v0 to v1 along the values. */
  rect(t: ChartTransform, g: number, v0: number, v1: number, thickness: number): ChartBox;
  /** Adds a line along the values from v0 to v1, `offset` pixels off `g`, to the current path. */
  along(
    ctx: CanvasRenderingContext2D,
    t: ChartTransform,
    g: number,
    offset: number,
    v0: number,
    v1: number,
  ): void;
  /** Adds a line across the groups at `v`, from `from` to `to` pixels off `g`, to the current path. */
  across(
    ctx: CanvasRenderingContext2D,
    t: ChartTransform,
    g: number,
    v: number,
    from: number,
    to: number,
  ): void;
  /** How far a pixel point is from `g` across the groups, and its value. */
  offset(
    t: ChartTransform,
    g: number,
    px: number,
    py: number,
  ): readonly [offset: number, v: number];
}

/** The placement for an orientation: rows put values along x, columns along y. */
export function groupPlacement(orientation: GroupOrientation): GroupPlacement {
  const horizontal = orientation === "horizontal";
  return {
    horizontal,
    x: (g, v) => (horizontal ? v : g),
    y: (g, v) => (horizontal ? g : v),
    at: (t, g, v) => (horizontal ? [t.x(v), t.y(g)] : [t.x(g), t.y(v)]),
    band: (t) => Math.abs(horizontal ? t.ky : t.kx),
    box: (g0, g1, v0, v1) =>
      horizontal
        ? { x: Math.min(v0, v1), w: Math.abs(v1 - v0), y: g0, h: g1 - g0 }
        : { x: g0, w: g1 - g0, y: Math.min(v0, v1), h: Math.abs(v1 - v0) },
    rect: (t, g, v0, v1, thickness) => {
      const center = horizontal ? t.y(g) : t.x(g);
      const a = horizontal ? t.x(v0) : t.y(v0);
      const b = horizontal ? t.x(v1) : t.y(v1);
      const along = { from: Math.min(a, b), size: Math.abs(b - a) };
      return horizontal
        ? { x: along.from, w: along.size, y: center - thickness / 2, h: thickness }
        : { x: center - thickness / 2, w: thickness, y: along.from, h: along.size };
    },
    along: (ctx, t, g, offset, v0, v1) => {
      if (horizontal) {
        ctx.moveTo(t.x(v0), t.y(g) + offset);
        ctx.lineTo(t.x(v1), t.y(g) + offset);
      } else {
        ctx.moveTo(t.x(g) + offset, t.y(v0));
        ctx.lineTo(t.x(g) + offset, t.y(v1));
      }
    },
    across: (ctx, t, g, v, from, to) => {
      if (horizontal) {
        ctx.moveTo(t.x(v), t.y(g) + from);
        ctx.lineTo(t.x(v), t.y(g) + to);
      } else {
        ctx.moveTo(t.x(g) + from, t.y(v));
        ctx.lineTo(t.x(g) + to, t.y(v));
      }
    },
    offset: (t, g, px, py) =>
      horizontal ? [py - t.y(g), t.invertX(px)] : [px - t.x(g), t.invertY(py)],
  };
}

/** The order groups are shown in. */
export type GroupSort = "given" | "slowest" | "fastest";

/** The groups' indexes in the order shown: as given, or by median, slowest or fastest first. */
export function groupOrder(medians: ReadonlyArray<number>, sort: GroupSort): Array<number> {
  const order = medians.map((_, index) => index);
  if (sort !== "given") {
    order.sort((a, b) => {
      const gap = (medians[a] ?? 0) - (medians[b] ?? 0);
      return sort === "slowest" ? -gap : gap;
    });
  }
  return order;
}

/** A box's numbers in words: "median 42 ms, p25 30 ms to p75 61 ms". */
export function boxWords(summary: BoxSummary, format: (value: number) => string): string {
  return `median ${format(summary.median)}, p25 ${format(summary.q1)} to p75 ${format(summary.q3)}`;
}

/** A tab-separated table of each group's numbers, for Copy as a table. */
export function summaryTable(
  rows: ReadonlyArray<{ readonly label: string; readonly summary: BoxSummary | null }>,
): string {
  const head = ["", "count", "min", "p25", "median", "p75", "max", "mean"].join("\t");
  return [
    head,
    ...rows.map(({ label, summary }) =>
      summary
        ? [
            label,
            summary.count,
            summary.min,
            summary.q1,
            summary.median,
            summary.q3,
            summary.max,
            summary.mean,
          ]
            .map((cell) => (typeof cell === "number" ? Number(cell.toPrecision(6)) : cell))
            .join("\t")
        : label,
    ),
  ].join("\n");
}
