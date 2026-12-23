import { numberFormats } from "@graffiti/shared/format/format.js";
import { SkeletonChart } from "@graffiti/ui/loading/Skeletons";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { useElementSize } from "@mantine/hooks";

import { ChartLegend } from "../ChartLegend.tsx";
import { seriesTotal } from "./timeChart.ts";
import type { TimeChartMarker, TimeChartSelection, TimeChartSeries } from "./timeChart.ts";
import { TimeChartPlot } from "./TimeChartPlot.tsx";

import classes from "./TimeChart.module.css";

export type { TimeChartMarker, TimeChartSelection, TimeChartSeries } from "./timeChart.ts";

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
 * one's total, given `legendTotals`), markers for
 * moments, and drag (or click) to select slots. The plot is drawn once the browser has measured
 * its width, behind a skeleton of its own size until then; the legend is known already, so it's
 * drawn for real.
 */
export function TimeChart(props: TimeChartProps) {
  const { series, height = 160, label, legendTotals = false, legend = true } = props;
  const numbers = numberFormats(useTimeClock().region);
  const format = props.format ?? ((value: number) => numbers.number(value));
  const { ref, width } = useElementSize();
  if (series === undefined) {
    return <SkeletonChart height={height} />;
  }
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
            height={height}
            width={width}
            format={format}
          />
        ) : (
          <SkeletonChart height={height} />
        )}
      </div>
      {legend && (series.length > 1 || (legendTotals && series.length > 0)) && (
        // An HTML legend, in stack order, that wraps on a phone.
        <div className={classes.legend}>
          <ChartLegend
            items={series.map((each) => ({
              id: each.id,
              label: each.label,
              color: each.color,
              value: legendTotals ? format(seriesTotal(each)) : undefined,
            }))}
          />
        </div>
      )}
    </div>
  );
}
