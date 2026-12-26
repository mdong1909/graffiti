import "@graffiti/ui/theme/chart-colors.css";
import { SERIES_COLORS } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { contrastRatio } from "@graffiti/shared/theme/oklch.ts";

/** Colors a chart draws in: the tool palette and gray. */
export type ChartColor = ToolColor | "gray";

/**
 * The six parts of a palette color: solid for bars, areas, and dots, line for what's too thin to
 * read in it (a line, an icon, a word), fill for a bar holding text, ink for the text on a fill, edge
 * for a fill that's hovered or selected, and outline for a row's bar, so its pale fill reads on a
 * light card (none on a dark one, where the fill reads alone).
 */
export type ChartColorPart = "solid" | "line" | "fill" | "ink" | "edge" | "outline";

/** The chart tokens that aren't a palette color or a step on a scale, each `--graffiti-chart-<name>` in the theme. */
export type ChartToken =
  | "grid"
  | "cursor"
  | "empty"
  | "ok"
  | "slow"
  | "failing"
  | "idle"
  | "error"
  | "panel"
  | "axis"
  | "text"
  | "cursor-line"
  | "hover"
  | "selection"
  | "brush"
  | "focus"
  | "cursor-label"
  | "cursor-label-ink";

/**
 * What a mark is filled or stroked with, resolved at draw time so a canvas follows the theme: a
 * token, a palette color's part (solid by default, or line for a stroke), a step on the heat scale (0 to 1, in blue or
 * another hue), or a step on the diff scale (-1, better, to 1, worse).
 */
export type ChartPaint =
  | ChartToken
  | { readonly color: ChartColor; readonly part?: ChartColorPart | undefined }
  | { readonly heat: number; readonly hue?: ChartColor | undefined }
  | { readonly diff: number }
  | { readonly css: string }
  | ChartInk;

/**
 * The ink for text on `on`, chosen when the theme draws it: the theme's text where it reads at
 * 4.5:1 or better, else whichever of it, the panel's color, and white reads best. `quiet` starts
 * from the axis color instead, for secondary text such as a size beside a name.
 */
export interface ChartInk {
  readonly on: ChartPaint;
  readonly quiet?: boolean | undefined;
}

/** How a bar in a row of marks paints: a turn, a job, or anything else on a lane that lasted. */
export interface ChartRowBarPaint {
  readonly fill: ChartPaint;
  readonly stroke: ChartPaint;
  readonly hatch: boolean;
}

/**
 * The paint for a row's bar in `color`: its fill, outlined so it reads on a light card, or striped
 * and edged when it's `hatched` (waiting, paused). Yellow's stripes are on gray, since its
 * own dark fill is brown. Every row primitive's bars and their legend's swatches paint through this, so they look alike.
 */
export function rowBarPaint(color: ChartColor, hatched = false): ChartRowBarPaint {
  return {
    fill: { color: hatched && color === "yellow" ? "gray" : color, part: "fill" },
    stroke: { color, part: hatched ? "edge" : "outline" },
    hatch: hatched,
  };
}

/**
 * The series color for the `index`th thing (a series, a lane, or a hash of a name), going round
 * `SERIES_COLORS` (`@graffiti/shared/theme/color.ts`) so neighbors stay apart.
 */
export function chartSeriesColor(index: number): ToolColor {
  const count = SERIES_COLORS.length;
  return SERIES_COLORS[((Math.trunc(index) % count) + count) % count] ?? "grape";
}

/** How many steps the heat and diff scales have. */
export const HEAT_STEPS = 9;
export const DIFF_STEPS = 9;

/** The heat step for an amount from 0 to 1, with 0 alone as the empty cell. */
export function heatStep(amount: number): number {
  return amount <= 0
    ? 0
    : Math.max(1, Math.min(HEAT_STEPS - 1, Math.ceil(amount * (HEAT_STEPS - 1))));
}

/**
 * An amount from 0 to 1 eased for the heat scale, so mid values still show against the most: a
 * profile's functions by their own time.
 */
export function easedHeat(amount: number): number {
  return Math.max(0, amount) ** 0.6;
}

/**
 * Where `amount` sits on the heat scale against `most`, from 0 to 1, on a log scale so one still
 * shows beside hundreds: a span against the longest, an import count against the most.
 */
export function logHeat(amount: number, most: number): number {
  return most <= 0 ? 0 : Math.log1p(Math.max(0, amount)) / Math.log1p(most);
}

/** The diff step for a change from -1 to 1, with the middle step as no change. */
export function diffStep(change: number): number {
  const middle = (DIFF_STEPS - 1) / 2;
  return Math.round(middle + Math.max(-1, Math.min(1, change)) * middle);
}

/** The contrast WCAG asks of body text, which every label on a fill reads at where it can. */
export const READABLE_CONTRAST = 4.5;

/**
 * Which of `inks` text on `fill` takes, by index, all as `#rrggbb`: the first where it reads at
 * `READABLE_CONTRAST`, so the theme's own text wins wherever it's readable, else whichever reads
 * best.
 */
export function readableInk(fill: string, inks: ReadonlyArray<string>): number {
  const first = inks[0];
  if (first && contrastRatio(fill, first) >= READABLE_CONTRAST) {
    return 0;
  }
  let best = 0;
  inks.forEach((ink, index) => {
    if (contrastRatio(fill, ink) > contrastRatio(fill, inks[best] ?? ink)) {
      best = index;
    }
  });
  return best;
}

/**
 * The ink for text on a fill, so a label reads whatever it sits on in either scheme: resolved by
 * contrast when the theme draws it (`ChartInk`). Every label on a filled mark takes it.
 */
export function inkOn(fill: ChartPaint | undefined, quiet?: boolean): ChartPaint {
  if (fill === undefined) {
    return quiet ? "axis" : "text";
  }
  return { on: fill, quiet };
}

/**
 * A paint as something thin takes it: a palette color without a part is its darker shade, since a
 * bright yellow or teal can't be read a pixel or two wide on a light card. A mark's stroke, its icon,
 * and text in a color all go through it.
 */
export function linePaint(paint: ChartPaint): ChartPaint {
  return typeof paint !== "string" && "color" in paint && paint.part === undefined
    ? { color: paint.color, part: "line" }
    : paint;
}

/** A chart token as a CSS value: `chartVar("grid")` is `var(--graffiti-chart-grid)`. */
export function chartVar(name: string): string {
  return `var(--graffiti-chart-${name})`;
}

const EMPTY = chartVar("empty");

/** A step on a hue's heat scale as CSS, mixed like blue's tokens are. */
function heatOf(hue: ChartColor, step: number): string {
  if (step === 0) {
    return EMPTY;
  }
  const share = Math.round(10 + (step / (HEAT_STEPS - 1)) * 90);
  return `color-mix(in oklab, light-dark(var(--mantine-color-${hue}-8), var(--mantine-color-${hue}-3)) ${share}%, ${EMPTY})`;
}

/**
 * A paint as a CSS value, for the DOM around a chart (a legend's swatch, a tooltip's, a row's
 * name): the same color the canvas draws.
 */
export function paintCss(paint: ChartPaint): string {
  if (typeof paint === "string") {
    return chartVar(paint);
  }
  // CSS can't weigh contrast, so the DOM takes the theme's text, which reads on every light fill.
  if ("on" in paint) {
    return chartVar(paint.quiet ? "axis" : "text");
  }
  if ("css" in paint) {
    return paint.css;
  }
  if ("color" in paint) {
    return chartVar(`${paint.color}-${paint.part ?? "solid"}`);
  }
  if ("heat" in paint) {
    const step = heatStep(paint.heat);
    return (paint.hue ?? "blue") === "blue"
      ? chartVar(`heat-${step}`)
      : heatOf(paint.hue ?? "blue", step);
  }
  return chartVar(`diff-${diffStep(paint.diff)}`);
}

/** A key naming a paint, so each is resolved once per theme. */
export function paintKey(paint: ChartPaint): string {
  if (typeof paint === "string") {
    return paint;
  }
  if ("on" in paint) {
    return `ink${paint.quiet ? "-quiet" : ""}:${paintKey(paint.on)}`;
  }
  if ("css" in paint) {
    return `css:${paint.css}`;
  }
  if ("color" in paint) {
    return `${paint.color}-${paint.part ?? "solid"}`;
  }
  if ("heat" in paint) {
    return `heat-${paint.hue ?? "blue"}-${heatStep(paint.heat)}`;
  }
  return `diff-${diffStep(paint.diff)}`;
}
