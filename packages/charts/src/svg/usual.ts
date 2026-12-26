import "@graffiti/ui/theme/chart-colors.css";
import { fbs } from "fbtee";

import type { ChartLegendItem } from "../ChartLegend.tsx";
import type { ChartPaint } from "../core/paint.ts";

/** How strong the band is: enough to see on a card in either scheme, and quieter than any column. */
export const USUAL_OPACITY = 0.16;

/** The band as a swatch. */
export const USUAL_PAINT: ChartPaint = {
  css: `color-mix(in srgb, var(--graffiti-chart-text) ${USUAL_OPACITY * 100}%, transparent)`,
};

/** What a chart's band of what's usual is called, in its legend and its tooltip. */
export function usualName(): string {
  return fbs("Usual", "Names the gray band on a chart that shows how much is usual at each time");
}

/**
 * The band in a legend, for a page that puts its key over the chart, beside the chart's title.
 * `TimeChart` draws it in its own legend otherwise.
 */
export function usualLegendItem(): ChartLegendItem {
  return { id: "usual", label: usualName(), mark: { kind: "fill", paint: USUAL_PAINT } };
}
