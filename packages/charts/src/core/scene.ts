import type { Icon } from "@phosphor-icons/react";

import type { ChartPoint } from "../internal/curve.ts";
import type { ChartPictures } from "./internal/draw.ts";
import type { ChartTheme } from "./internal/theme.ts";
import type { ChartTransform } from "./internal/transform.ts";
import type { ChartPaint } from "./paint.ts";

/** A box in data space. */
export interface ChartBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Which pass draws a mark: gridlines and bands behind, the data, then labels and pins on top. */
export type ChartLayer = "back" | "marks" | "front";

interface MarkBase<D> {
  /** A mark someone can point at has an id and its datum: it's hovered, selected, and focused. */
  readonly id?: string | undefined;
  readonly datum?: D | undefined;
  readonly fill?: ChartPaint | undefined;
  readonly stroke?: ChartPaint | undefined;
  /** Stroke width in pixels. */
  readonly lineWidth?: number | undefined;
  readonly dash?: ReadonlyArray<number> | undefined;
  readonly opacity?: number | undefined;
  readonly layer?: ChartLayer | undefined;
  /** Whether it fades while something else is lit; true for marks with an id. */
  readonly fades?: boolean | undefined;
}

/** Text drawn inside a rect, cut to fit as the rect grows and shrinks with zoom. */
export interface ChartRectLabel {
  readonly text: string;
  /** The text's color; the fill's ink when the fill is a palette color, else the theme's text. */
  readonly ink?: ChartPaint | undefined;
  readonly font?: "ui" | "mono" | undefined;
  readonly weight?: 400 | 500 | 600 | undefined;
  readonly align?: "start" | "center" | undefined;
  /** Drawn after the rect's right edge when it doesn't fit inside, like a span's duration. */
  readonly after?: string | undefined;
}

/** A bar, a cell, a span, a frame, a tile: x and w on the x axis, y and h on the y axis, in data space. */
export interface ChartRect<D> extends MarkBase<D> {
  readonly kind: "rect";
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Corner radius in pixels, drawn as a squircle. */
  readonly radius?: number | undefined;
  /** The narrowest it draws, in pixels, so a span shorter than a pixel still shows; 1 by default. */
  readonly minWidth?: number | undefined;
  /** Pixels taken off each side, so neighbors keep a gap however far they zoom. */
  readonly inset?: number | undefined;
  /** Diagonal stripes over the fill: still running, estimated, or missing data. */
  readonly hatch?: boolean | undefined;
  readonly label?: ChartRectLabel | undefined;
}

/** A dot, ring, diamond, square, icon, or photo at a point; its size is in pixels at any zoom. */
export interface ChartPointMark<D> extends MarkBase<D> {
  readonly kind: "point";
  readonly x: number;
  readonly y: number;
  /** Radius in pixels. */
  readonly r: number;
  readonly shape?: "dot" | "ring" | "diamond" | "square" | undefined;
  /** A Phosphor icon drawn inside, in `iconPaint`. */
  readonly icon?: Icon | undefined;
  readonly iconPaint?: ChartPaint | undefined;
  /** A photo's URL, clipped round inside the shape. */
  readonly photo?: string | undefined;
}

/** Text over a path, like a message's name over its arrow. */
export interface ChartPathLabel {
  readonly text: string;
  /** Quieter text after it, like how long a call took. */
  readonly after?: string | undefined;
}

/**
 * A line through points in data space, or an area when `close` is given: down to a baseline, or
 * back along a second line, for a band.
 */
export interface ChartPath<D> extends MarkBase<D> {
  readonly kind: "path";
  /**
   * With `curve: "bezier"`, a cubic Bézier: its start, then two controls and an end for each
   * stretch, like an edge between two cards (`bendCurve` in `@graffiti/charts/graph/graph.ts`).
   */
  readonly points: ReadonlyArray<ChartPoint>;
  /**
   * The parts of `points` it runs through, each from its first point's index to its last's, for a
   * line with gaps; all of them by default. With `close`, the second line has a point for each.
   */
  readonly stretches?: ReadonlyArray<PathStretch> | undefined;
  readonly curve?: "linear" | "monotone" | "step" | "bezier" | undefined;
  /** How far from its line, in pixels, the pointer still finds it; half its width by default. */
  readonly reach?: number | undefined;
  readonly close?:
    | { readonly baseline: number }
    | { readonly along: ReadonlyArray<ChartPoint> }
    | undefined;
  /**
   * A head at its last point, pointing along its last stretch, in its stroke's paint: filled for a
   * call or a dependency, open for a reply or a message that expects none.
   */
  readonly arrow?: "filled" | "open" | undefined;
  /**
   * Text over the middle of its ends in its stroke's paint, cut to the room between them; beside
   * it when it loops back to where it started. Pointing at the text points at the path.
   */
  readonly label?: ChartPathLabel | undefined;
}

/** The indexes of the first and the last of a path's points that it runs through without a gap. */
export type PathStretch = readonly [first: number, last: number];

/** A path's line and its way back in pixels, for each stretch it runs through without a gap. */
export function pathStretches(
  mark: ChartPath<unknown>,
  line: ReadonlyArray<ChartPoint>,
  back: ReadonlyArray<ChartPoint>,
): ReadonlyArray<{ line: ReadonlyArray<ChartPoint>; back: ReadonlyArray<ChartPoint> }> {
  return mark.stretches === undefined
    ? [{ line, back }]
    : mark.stretches.map(([first, last]) => ({
        line: line.slice(first, last + 1),
        back: back.slice(first, last + 1),
      }));
}

/** A line across the whole plot at one value: a marker in time, a threshold, a gridline. */
export interface ChartRule<D> extends MarkBase<D> {
  readonly kind: "rule";
  readonly axis: "x" | "y";
  readonly at: number;
  /** A label at its top (x) or start (y). */
  readonly label?: string | undefined;
}

/** Text at a point in data space, moved by `dx` and `dy` pixels. */
export interface ChartText<D> extends MarkBase<D> {
  readonly kind: "text";
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly dx?: number | undefined;
  readonly dy?: number | undefined;
  readonly align?: CanvasTextAlign | undefined;
  readonly font?: "ui" | "mono" | undefined;
  readonly weight?: 400 | 500 | 600 | undefined;
  readonly size?: number | undefined;
  /** Hidden when narrower than this many pixels are free around it, as measured by the primitive. */
  readonly maxWidth?: number | undefined;
  /** Ringed in the panel's color, for text over the plot, so marks crossing it never cross it out. */
  readonly halo?: boolean | undefined;
}

/**
 * A node's card in a graph or a map: a box with an icon, or a status dot, before its title, and a
 * line of detail under it. It's laid out in its own pixels and drawn at the x axis' scale, so it
 * grows and shrinks with the zoom like the rest of a chart whose axes share one scale.
 */
export interface ChartCard<D> extends MarkBase<D> {
  readonly kind: "card";
  /** Its box in data space, which is its size in pixels at a scale of 1. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly title: string;
  readonly font?: "ui" | "mono" | undefined;
  /** Before the title, in `iconPaint`. */
  readonly icon?: Icon | undefined;
  readonly iconPaint?: ChartPaint | undefined;
  /** A status dot: before the title, or at the end of its line when there's an icon. */
  readonly dot?: ChartPaint | undefined;
  /**
   * The line under the title, and what's at its end, like a rate and a p99. It starts under the
   * title, or at the card's left when something ends it.
   */
  readonly detail?: string | undefined;
  readonly detailEnd?: string | undefined;
  /** Both lines' color, for a card on a strong fill; the title is the text's and the detail the axis' otherwise. */
  readonly ink?: ChartPaint | undefined;
}

/** Anything else, drawn by the primitive in pixels; `box` is its extent in data space, for the index. */
export interface ChartCustom<D> extends MarkBase<D> {
  readonly kind: "custom";
  readonly box: ChartBox;
  /** Draws it; `pictures` loads an image by its URL and redraws the chart once it's loaded. */
  draw(
    ctx: CanvasRenderingContext2D,
    transform: ChartTransform,
    theme: ChartTheme,
    pictures: ChartPictures,
  ): void;
  /** Whether the pixel point is on it; its box when left out. */
  hit?: ((px: number, py: number, transform: ChartTransform) => boolean) | undefined;
  /**
   * Traces its shape as a path in pixels, without stroking it, for the outline hover and focus
   * draw around it: a violin's curve, a ridge's crest. A rounded box around `box` when left out.
   */
  outline?: ((ctx: CanvasRenderingContext2D, transform: ChartTransform) => void) | undefined;
}

/**
 * Many things someone can point at in one mark, found by arithmetic on an index rather than one
 * mark each: a heatmap's cells, a hexbin's hexagons, a crosshair's steps. Each part has an id of
 * its own, hovered, selected, focused, and linked like a mark's; the mark itself has none.
 */
export interface ChartIndexedMark<D> extends MarkBase<D> {
  readonly kind: "indexed";
  readonly id?: undefined;
  readonly datum?: undefined;
  /** Its extent in data space, for the index. */
  readonly box: ChartBox;
  /** Draws every part, in pixels; left out when another mark draws them. */
  draw?:
    | ((
        ctx: CanvasRenderingContext2D,
        transform: ChartTransform,
        theme: ChartTheme,
        pictures: ChartPictures,
      ) => void)
    | undefined;
  /** The part under a pixel point, or null where there's none. */
  partAt(px: number, py: number, transform: ChartTransform): string | null;
  /** A part's datum, or undefined when no part has the id. */
  datumOf(id: string): D | undefined;
  /** A part's extent in data space: where the keys measure from, a zoom goes, and a tooltip sits. */
  boxOf(id: string): ChartBox | null;
  /** The part the keys start on, or null when there's none. */
  first(): string | null;
  /** The part the arrow keys move to from part `id` in the parts' own order; null leaves it to the nearest mark that way. */
  next?: ((id: string, direction: "left" | "right" | "up" | "down") => string | null) | undefined;
  /** The nearest part from a point in data space in a direction, for keys moving in from another mark. */
  toward?:
    | ((x: number, y: number, direction: "left" | "right" | "up" | "down") => string | null)
    | undefined;
  /** Visits every part, for linked charts; left out, its parts light nothing elsewhere. */
  each?: ((visit: (id: string, datum: D) => void) => void) | undefined;
  /**
   * Where along x in data space the shared cursor sits while part `id` is pointed at, for parts
   * read at one place (a crosshair's steps); it follows the pointer when left out.
   */
  place?: ((id: string) => number) | undefined;
  /** Traces a part's outline in pixels, without stroking it; a rounded box around `boxOf` by default. */
  outline?:
    | ((ctx: CanvasRenderingContext2D, id: string, transform: ChartTransform) => void)
    | undefined;
}

/** Everything a scene can draw. */
export type ChartMark<D> =
  | ChartRect<D>
  | ChartPointMark<D>
  | ChartPath<D>
  | ChartRule<D>
  | ChartText<D>
  | ChartCard<D>
  | ChartCustom<D>
  | ChartIndexedMark<D>;

const LAYER_ORDER: Record<ChartLayer, number> = { back: 0, marks: 1, front: 2 };

/** The marks in drawing order: by layer, then in the order the primitive gave them. */
export function orderMarks<D>(marks: ReadonlyArray<ChartMark<D>>): ReadonlyArray<ChartMark<D>> {
  if (marks.every((mark) => (mark.layer ?? "marks") === "marks")) {
    return marks;
  }
  return marks
    .map((mark, index) => ({ mark, index, layer: LAYER_ORDER[mark.layer ?? "marks"] }))
    .sort((a, b) => a.layer - b.layer || a.index - b.index)
    .map((entry) => entry.mark);
}

/** A mark's extent in data space, or null for a rule, which spans the whole plot. */
export function markBox<D>(mark: ChartMark<D>): ChartBox | null {
  switch (mark.kind) {
    case "card":
      return { x: mark.x, y: mark.y, w: mark.w, h: mark.h };
    case "rect":
      return {
        x: Math.min(mark.x, mark.x + mark.w),
        y: Math.min(mark.y, mark.y + mark.h),
        w: Math.abs(mark.w),
        h: Math.abs(mark.h),
      };
    case "point":
    case "text":
      return { x: mark.x, y: mark.y, w: 0, h: 0 };
    case "path": {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      const all =
        mark.close && "along" in mark.close ? [...mark.points, ...mark.close.along] : mark.points;
      for (const [x, y] of all) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      if (mark.close && "baseline" in mark.close) {
        y0 = Math.min(y0, mark.close.baseline);
        y1 = Math.max(y1, mark.close.baseline);
      }
      return all.length === 0
        ? { x: 0, y: 0, w: 0, h: 0 }
        : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    case "custom":
    case "indexed":
      return mark.box;
    case "rule":
      return null;
  }
}

/** Whether someone can point at a mark: it has an id and a datum. */
export function isPointable<D>(
  mark: ChartMark<D>,
): mark is Exclude<ChartMark<D>, ChartIndexedMark<D>> & { id: string; datum: D } {
  return mark.id !== undefined && mark.datum !== undefined;
}

const warned = new Set<string>();

/**
 * Says once, in development, what a primitive got wrong that the chart works around, like two
 * marks sharing an id; production stays quiet.
 */
export function warnChart(message: string): void {
  if (import.meta.env.DEV && !warned.has(message)) {
    warned.add(message);
    // oxlint-disable-next-line no-console -- a developer fixes these, so they go where they look
    console.warn(`@graffiti/charts: ${message}`);
  }
}
