import { paintCss, paintKey, readableInk } from "../paint.ts";
import type { ChartPaint } from "../paint.ts";

/** The chart tokens, resolved for one theme, that a canvas draws with. */
export interface ChartTheme {
  readonly font: string;
  readonly mono: string;
  readonly fontSize: number;
  readonly row: number;
  readonly bar: number;
  readonly gap: number;
  readonly radius: number;
  readonly tickGap: number;
  readonly labelMin: number;
  /** A paint as a color the canvas takes, resolved once per theme. */
  paint(paint: ChartPaint): string;
}

/**
 * Reads the chart tokens through a hidden element inside `host`, so `light-dark()`, `color-mix()`,
 * and the color-blind status setting resolve as they do in the page. Colors are resolved the first
 * time they're drawn and kept, so a color first drawn on hover costs one style read. An ink
 * (`inkOn`) is chosen by contrast against its fill, read as the fill lands on the card.
 */
export function readChartTheme(host: HTMLElement): ChartTheme {
  let probe = host.querySelector<HTMLSpanElement>(":scope > [data-chart-probe]");
  if (!probe) {
    probe = document.createElement("span");
    probe.dataset.chartProbe = "";
    probe.style.display = "none";
    host.appendChild(probe);
  }
  const reader = probe;
  const colors = new Map<string, string>();
  let pixel: CanvasRenderingContext2D | null | undefined;
  // A color as `#rrggbb`, drawn over the card the way a fill lands on it.
  const hex = (color: string): string => {
    pixel ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!pixel) {
      return "#000000";
    }
    pixel.fillStyle = theme.paint("panel");
    pixel.fillRect(0, 0, 1, 1);
    pixel.fillStyle = color;
    pixel.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = pixel.getImageData(0, 0, 1, 1).data;
    return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  };
  const style = getComputedStyle(host);
  const px = (name: string, fallback: number) =>
    Number.parseFloat(style.getPropertyValue(`--graffiti-chart-${name}`)) || fallback;
  const theme: ChartTheme = {
    font: style.fontFamily,
    mono: style.getPropertyValue("--mantine-font-family-monospace").trim() || "monospace",
    fontSize: px("font-size", 11),
    row: px("row", 24),
    bar: px("bar", 16),
    gap: px("gap", 1),
    // The radius is a theme radius in rem, so it's read through a property that resolves to pixels.
    radius: (() => {
      reader.style.borderRadius = "var(--graffiti-chart-radius)";
      return Number.parseFloat(getComputedStyle(reader).borderTopLeftRadius) || 4;
    })(),
    tickGap: px("tick-gap", 90),
    labelMin: px("label-min", 36),
    paint(paint) {
      const key = paintKey(paint);
      const known = colors.get(key);
      if (known) {
        return known;
      }
      let value: string;
      if (typeof paint !== "string" && "on" in paint) {
        const inks = [theme.paint(paint.quiet ? "axis" : "text"), theme.paint("panel"), "#ffffff"];
        value = inks[readableInk(hex(theme.paint(paint.on)), inks.map(hex))] ?? "";
      } else {
        reader.style.color = paintCss(paint);
        value = getComputedStyle(reader).color;
      }
      colors.set(key, value);
      return value;
    },
  };
  return theme;
}
