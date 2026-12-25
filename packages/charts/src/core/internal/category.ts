import type { ChartColor } from "../paint.ts";
import type { ChartTransform } from "./transform.ts";

/** One category on a band axis: a group, a metric, a column, a folder. */
export interface ChartCategory {
  readonly id: string;
  readonly label: string;
  /** Where its band starts and ends in data space; the `i`th category spans `i` to `i + 1` otherwise. */
  readonly from?: number | undefined;
  readonly to?: number | undefined;
  /** A dot before its name, drawn only when the categories' colors differ. */
  readonly color?: ChartColor | null | undefined;
}

/**
 * An axis of categories, one band each, whose names are text people can copy. In a `Chart`, a
 * name lights while a mark in its band is hovered, selected, or lit from a linked chart, so a
 * selection stays lit while another band is hovered. Rows' names sit in the gutter left of the plot, `labels` pixels wide; columns'
 * names sit under the plot, as tall as they need and at least `labels`, or over it in a gutter
 * `labels` pixels tall.
 */
export interface ChartCategorySpec {
  readonly type: "category";
  readonly categories: ReadonlyArray<ChartCategory>;
  /** Which category a mark is in, from its id, or null for none; names light only with it. */
  readonly of?: ((id: string) => string | null) | undefined;
  /** Names in monospace, for routes and paths, or in the chart's own font. */
  readonly font?: "ui" | "mono" | undefined;
  /** How many lines a long name wraps onto before it's cut, breaking before slashes; 1 by default. */
  readonly lines?: number | undefined;
  /**
   * Where a name sits along its band: rows' names against the plot by default and columns'
   * centered on their band.
   */
  readonly align?: "start" | "center" | "end" | undefined;
  /** Rows' names sit on their band's baseline, beside shapes that stand on it, not in its middle. */
  readonly baseline?: boolean | undefined;
  /** Columns' names go over the plot rather than under it. */
  readonly side?: "top" | "bottom" | undefined;
  /** Columns' names slant up at 45°, so long names fit over narrow bands. */
  readonly rotate?: boolean | undefined;
}

/** The narrowest column whose name is drawn level, in pixels; narrower ones go unnamed. */
export const CATEGORY_MIN_BAND = 12;

/** Slanted names take a smaller size over columns narrower than this, so neighbors don't touch. */
const SMALL_SLANT_BAND = 18;

/** One category's name and where it goes, in pixels from the start of the plot along its axis. */
export interface ChartCategoryName {
  readonly category: ChartCategory;
  /** Where its band starts on screen along the axis, kept inside the plot. */
  readonly start: number;
  /** How long its band is on screen, kept inside the plot. */
  readonly length: number;
  /** For a slanted name, the middle of its band, where it starts. */
  readonly middle: number;
  /** A slanted name over a narrow column takes a smaller size. */
  readonly small: boolean;
}

/** Where the `index`th category's band starts and ends in data space. */
export function categorySpan(category: ChartCategory, index: number): readonly [number, number] {
  return [category.from ?? index, category.to ?? index + 1];
}

/**
 * How big each of `count` bands is, in pixels: an even share of `room`, but never smaller than
 * `min` nor larger than `max`, as a matrix's cells are.
 */
export function categoryBand(room: number, count: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, room / Math.max(1, count)));
}

/**
 * The names to draw along an axis through `transform`, each placed over its band on screen. A band
 * out of view has none; a level column's name needs `CATEGORY_MIN_BAND` pixels of its band in view,
 * and a slanted one needs its band's middle in view.
 */
export function categoryNames(
  axis: "x" | "y",
  spec: ChartCategorySpec,
  transform: Pick<ChartTransform, "x" | "y" | "width" | "height">,
): Array<ChartCategoryName> {
  const along = axis === "x" ? transform.width : transform.height;
  const toScreen = (value: number) => (axis === "x" ? transform.x(value) : transform.y(value));
  const slanted = axis === "x" && spec.rotate === true;
  const names: Array<ChartCategoryName> = [];
  spec.categories.forEach((category, index) => {
    const [from, to] = categorySpan(category, index);
    const a = toScreen(from);
    const b = toScreen(to);
    const start = Math.max(0, Math.min(a, b));
    const end = Math.min(along, Math.max(a, b));
    const middle = (a + b) / 2;
    const band = Math.abs(b - a);
    const shown = slanted
      ? middle >= 0 && middle <= along
      : axis === "x"
        ? end - start >= CATEGORY_MIN_BAND
        : end > start;
    if (shown) {
      names.push({
        category,
        start,
        length: end - start,
        middle,
        small: slanted && band < SMALL_SLANT_BAND,
      });
    }
  });
  return names;
}

/** The ids of the categories lit by the marks `ids`, through the spec's `of`. */
export function categoriesLit(
  spec: ChartCategorySpec,
  ids: Iterable<string>,
): ReadonlySet<string> | undefined {
  const { of } = spec;
  if (!of) {
    return undefined;
  }
  const lit = new Set<string>();
  for (const id of ids) {
    const category = of(id);
    if (category !== null) {
      lit.add(category);
    }
  }
  return lit;
}
