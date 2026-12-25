import type { ReactElement } from "react";

import { paintCss } from "../../core/paint.ts";
import type { ChartBands } from "../../internal/scale.ts";
import { slotRuns } from "../timeChart.ts";
import type { TimeChartPlotBox, TimeChartUsual } from "../timeChart.ts";
import { USUAL_OPACITY } from "../usual.ts";

/**
 * What's usual behind the columns: a gray band from the least to the most in each slot, joined from
 * middle to middle and out to the edge at either end of a run. A slot nothing is known of has none,
 * and where nothing is what's usual, the band is a line on the axis.
 */
export function TimeChartUsualBand({
  usual,
  bands,
  y,
}: {
  usual: ReadonlyArray<TimeChartUsual | null>;
  bands: ChartBands;
  y: (value: number) => number;
}): ReactElement {
  return (
    <g>
      {slotRuns(usual.length, (slot) => usual[slot] !== null).map(({ from, to }) => {
        const edge = (read: (band: TimeChartUsual) => number) => {
          const at = (slot: number) => y(read(usual[slot] ?? { low: 0, high: 0 }));
          return [
            [bands.start(from), at(from)],
            ...Array.from({ length: to - from + 1 }, (_, index) => [
              bands.center(from + index),
              at(from + index),
            ]),
            [bands.start(to) + bands.band, at(to)],
          ];
        };
        const outline = [...edge(({ high }) => high), ...edge(({ low }) => low).reverse()];
        const paint = paintCss("text");
        return (
          <path
            key={from}
            data-usual=""
            d={`M${outline.map((point) => point.join(",")).join("L")}Z`}
            fill={paint}
            stroke={paint}
            strokeWidth={1.5}
            strokeLinejoin="round"
            opacity={USUAL_OPACITY}
          />
        );
      })}
    </g>
  );
}

/** Stripes as the canvas charts draw them, rising to the right, to fill with. */
export function StripePattern({ id, stroke }: { id: string; stroke: string }): ReactElement {
  return (
    <pattern
      id={id}
      width={3.5}
      height={3.5}
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(45)"
    >
      <line x1={0.5} y1={0} x2={0.5} y2={3.5} stroke={stroke} strokeWidth={1} />
    </pattern>
  );
}

/** Slots nothing was read of: a striped stretch the height of the plot, so none reads as none. */
export function TimeChartUnread({
  from,
  to,
  bands,
  plot,
  stripes,
}: {
  from: number;
  to: number;
  bands: ChartBands;
  plot: TimeChartPlotBox;
  /** The stripes' pattern, as a paint. */
  stripes: string;
}): ReactElement {
  const box = {
    x: bands.start(from),
    y: plot.top,
    width: (to - from + 1) * bands.band,
    height: plot.bottom - plot.top,
  };
  return (
    <g data-unread="">
      <rect {...box} fill={paintCss("idle")} opacity={0.3} />
      <rect {...box} fill={stripes} opacity={0.2} />
    </g>
  );
}
