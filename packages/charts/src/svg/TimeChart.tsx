import { numberFormats } from "@graffiti/shared/format/format.js";
import { SkeletonChart } from "@graffiti/ui/loading/Skeletons";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { useElementSize } from "@mantine/hooks";

import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartLegendItem } from "../ChartLegend.tsx";
import { TimeChartPlot } from "./internal/TimeChartPlot.tsx";
import { seriesTotal } from "./timeChart.ts";
import type {
  TimeChartMarker,
  TimeChartMissing,
  TimeChartSelection,
  TimeChartSeries,
  TimeChartStretch,
  TimeChartUsual,
} from "./timeChart.ts";
import { usualLegendItem } from "./usual.ts";

import classes from "./TimeChart.module.css";

export type {
  TimeChartMarker,
  TimeChartMissing,
  TimeChartSelection,
  TimeChartSeries,
  TimeChartStretch,
  TimeChartUsual,
} from "./timeChart.ts";

export type TimeChartProps = {
  /** When the first slot starts. */
  from: number;
  /** How long each slot is, in milliseconds. */
  step: number;
  /**
   * Stacked in this order, bottom first; every series has a count per slot. `undefined` inside a
   * `Placeholder`, while it isn't known: the chart's empty grid.
   */
  series: ReadonlyArray<TimeChartSeries> | undefined;
  markers?: ReadonlyArray<TimeChartMarker> | undefined;
  selection?: TimeChartSelection | null | undefined;
  /** Lets people drag (or click) to select slots; called with null when they clear it. */
  onSelect?: ((selection: TimeChartSelection | null) => void) | undefined;
  /**
   * What's usual in each slot, as a gray band behind the columns, from history the page can read;
   * null for a slot there isn't enough of it for. Left out, no band.
   */
  usual?: ReadonlyArray<TimeChartUsual | null> | undefined;
  /** Stretches far from what's usual, tinted and named, for a page that can tell. */
  unusual?: ReadonlyArray<TimeChartStretch> | undefined;
  /**
   * Stretches nothing was read of, striped, so they don't read as nothing happening. Their slots
   * can't be picked, and the column of one read in part is striped too.
   */
  missing?: ReadonlyArray<TimeChartMissing> | undefined;
  /** Whether the last slot isn't over, so its column is striped and a short one isn't a fall. */
  filling?: boolean | undefined;
  height?: number | undefined;
  /** How a count reads on the axis, in the tooltip, and in the legend's totals: 34393 as "34.4K". */
  format?: ((value: number) => string) | undefined;
  /**
   * Puts each series' total over the window beside its name in the legend, for a chart whose
   * totals matter while nothing is hovered (what each account spent this fortnight). The legend
   * then shows for a single series too.
   */
  legendTotals?: boolean | undefined;
  /**
   * Leaves the legend out, for a chart whose series are already named right above it, as filter
   * toggles in the same colors are.
   */
  legend?: boolean | undefined;
  /** What the whole chart shows, for screen readers: "48 changes in the last 24 hours, by half hour". */
  label: string;
};

/**
 * Counts over a window of time as columns, stacked by series: a tooltip listing every series at
 * the slot under the pointer (or keyboard focus), a legend once there are two series (with each
 * one's total, given `legendTotals`), markers for moments, and drag (or click) to select slots. It can
 * also say what's `usual`, `unusual`, `missing`, and still `filling`. The plot is drawn once the browser has measured
 * its width, behind a skeleton of its own size until then; the legend is known already, so it's
 * drawn for real.
 */
export function TimeChart(props: TimeChartProps) {
  const { series, height = 160, label, legendTotals = false, legend = true } = props;
  const numbers = numberFormats(useTimeClock().region);
  const format = props.format ?? ((value: number) => numbers.number(value));
  const { ref, width } = useElementSize();
  // What's drawn besides the columns, each named once.
  const extras: ReadonlyArray<ChartLegendItem> = [
    ...(props.usual ? [usualLegendItem()] : []),
    ...[...new Set(props.missing?.map(({ why }) => why))].map((why): ChartLegendItem => ({
      id: `missing:${why}`,
      label: why,
      mark: { kind: "fill", paint: "idle", hatched: true },
    })),
  ];
  if (series === undefined) {
    return <SkeletonChart height={height} />;
  }
  const named = series.length > 1 || (legendTotals && series.length > 0);
  return (
    <div role="group" aria-label={label}>
      <div ref={ref}>
        {width > 0 ? (
          <TimeChartPlot
            from={props.from}
            step={props.step}
            series={series}
            markers={props.markers}
            selection={props.selection}
            onSelect={props.onSelect}
            usual={props.usual}
            unusual={props.unusual}
            missing={props.missing}
            filling={props.filling}
            height={height}
            width={width}
            format={format}
          />
        ) : (
          <SkeletonChart height={height} />
        )}
      </div>
      {legend && (named || extras.length > 0) && (
        // An HTML legend, in stack order, that wraps on a phone.
        <div className={classes.legend}>
          <ChartLegend
            items={[
              ...(named
                ? series.map((each) => ({
                    id: each.id,
                    label: each.label,
                    color: each.color,
                    value: legendTotals ? format(seriesTotal(each)) : undefined,
                  }))
                : []),
              ...extras,
            ]}
          />
        </div>
      )}
    </div>
  );
}
