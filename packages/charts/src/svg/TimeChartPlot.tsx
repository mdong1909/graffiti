import { isPaletteColor, seriesSwatch } from "@graffiti/shared/theme/color.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { VisuallyHidden } from "@mantine/core";
import { useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { ChartTooltip } from "../ChartTooltip.tsx";
import { bandScale, linearScale, niceTicks, spacedTicks, valueExtent } from "../scale.ts";
import { TOOLTIP_OFFSET } from "../tooltip.ts";
import { stepPoint } from "./sparkPoints.ts";
import {
  labelCenter,
  markerSlots,
  plotBox,
  settleSelection,
  slotNamer,
  stackTotals,
} from "./timeChart.ts";
import type { TimeChartMarker, TimeChartSelection, TimeChartSeries } from "./timeChart.ts";
import type { TimeChartProps } from "./TimeChart.tsx";
import {
  TimeChartAxisBottom,
  TimeChartAxisLeft,
  TimeChartGrid,
  measureLabel,
} from "./TimeChartAxis.tsx";

import classes from "./TimeChart.module.css";

/** The least room between two times along the bottom, in pixels. */
const MIN_TICK_GAP = 48;
/** The widest a column gets, however few slots there are. */
const MAX_BAR = 24;

/** A series' columns' color: a palette color at its series shade, or its own CSS color. */
function seriesFill(series: TimeChartSeries): string {
  return isPaletteColor(series.color) ? seriesSwatch(series.color) : series.color;
}

/** Nothing, as one value, so a default keeps what depends on it from rerunning. */
const NO_MARKERS: ReadonlyArray<TimeChartMarker> = [];

/**
 * `TimeChart`'s plot at a measured `width`: gridlines at round counts, a stacked column per slot,
 * the times along the bottom spaced so they never touch, markers, and, for the slot under the
 * pointer or keyboard focus, a band behind its column and a card listing every series there.
 */
export function TimeChartPlot({
  from,
  step,
  series,
  markers = NO_MARKERS,
  selection,
  onSelect,
  height,
  width,
  format,
}: Omit<TimeChartProps, "series" | "height" | "format" | "label"> & {
  series: ReadonlyArray<TimeChartSeries>;
  height: number;
  width: number;
  format: (value: number) => string;
}) {
  const clock = useTimeClock();
  const totals = useMemo(() => stackTotals(series), [series]);
  const slots = totals.length;
  // What each slot is called: the axis shows where it starts, the tooltip its whole range.
  const names = useMemo(() => {
    const name = slotNamer(step, slots * step, clock);
    return Array.from({ length: slots }, (_, index) => name(from + index * step));
  }, [from, step, slots, clock]);

  const marks = markerSlots(markers, from, step, slots);
  const marked = marks.length > 0;
  const plot = useMemo(() => plotBox(width, height, marked), [width, height, marked]);
  const bands = bandScale(slots, [plot.left, plot.right], { maxBar: MAX_BAR });
  const bar = Math.min(MAX_BAR, Math.floor(bands.band * 0.8));
  const yTicks = niceTicks(Math.max(0, valueExtent(totals)[1]));
  const y = linearScale([0, yTicks.at(-1) ?? 1], [plot.bottom, plot.top]);

  // The times that fit: always the first and last, kept inside the chart, then every one that
  // leaves room on both sides. Measuring reads the page's font, so it's done once per set of
  // times and size, never as the pointer moves.
  const xTicks = useMemo(() => {
    const widths = names.map((each) => measureLabel(each.tick));
    const centers = bandScale(slots, [plot.left, plot.right], { maxBar: MAX_BAR });
    const tickAt = (index: number) => labelCenter(centers.center(index), widths[index] ?? 0, width);
    return spacedTicks(slots, tickAt, (index) => widths[index] ?? 0, MIN_TICK_GAP).map((index) => ({
      at: tickAt(index),
      label: names[index]?.tick ?? "",
    }));
  }, [names, slots, plot, width]);

  const [active, setActive] = useState<number | null>(null);
  const [drag, setDrag] = useState<TimeChartSelection | null>(null);
  const shown = drag ?? selection ?? null;

  const slotAt = (event: PointerEvent<SVGSVGElement>): number | null => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const top = event.clientY - box.top;
    const inside = x >= plot.left && x <= plot.right && top >= plot.top && top <= plot.bottom;
    return inside && slots > 0 ? bands.indexAt(x) : null;
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const index = slotAt(event);
    setActive(index);
    if (drag && index !== null && index !== drag.to) {
      setDrag({ from: drag.from, to: index });
    }
  };
  const press = (event: PointerEvent<SVGSVGElement>) => {
    const index = slotAt(event);
    setActive(index);
    if (onSelect && index !== null) {
      setDrag({ from: index, to: index });
    }
  };
  const release = () => {
    if (drag) {
      onSelect?.(settleSelection(drag, selection));
    }
    setDrag(null);
  };
  const key = (event: KeyboardEvent<SVGSVGElement>) => {
    const next = stepPoint(event.key, active, slots - 1);
    if (next !== null && slots > 0) {
      event.preventDefault();
      setActive(next);
    }
  };

  // The card sits at the plot's top, beside the slot.
  const box = useRef<HTMLDivElement>(null);

  const items =
    active === null
      ? []
      : series.map((each) => ({
          id: each.id,
          label: each.label,
          color: seriesFill(each),
          value: format(each.values[active] ?? 0),
        }));
  const said =
    active === null
      ? ""
      : [names[active]?.name, ...items.map((item) => `${item.label} ${item.value}`)].join(", ");

  return (
    <div ref={box} className={classes.chart} data-dragging={drag ? "" : undefined}>
      {shown && (
        <div
          className={classes.band}
          style={{
            left: bands.start(Math.min(shown.from, shown.to)),
            top: plot.top,
            width: (Math.abs(shown.to - shown.from) + 1) * bands.band,
            height: plot.bottom - plot.top,
          }}
        />
      )}
      <svg
        className={classes.surface}
        width={width}
        height={height}
        tabIndex={0}
        onPointerMove={move}
        onPointerDown={press}
        onPointerUp={release}
        onPointerLeave={() => {
          setActive(null);
          setDrag(null);
        }}
        onFocus={() => setActive((current) => current ?? Math.max(0, slots - 1))}
        onBlur={() => setActive(null)}
        onKeyDown={key}
      >
        <TimeChartGrid ys={yTicks.map(y)} left={plot.left} right={plot.right} />
        {active !== null && (
          <rect
            className={classes.cursor}
            x={bands.start(active)}
            y={plot.top}
            width={bands.band}
            height={plot.bottom - plot.top}
          />
        )}
        {totals.map((_, index) => {
          let base = 0;
          return (
            // A slot's index is its identity: slots never reorder.
            <g key={index}>
              {series.map((each) => {
                const value = each.values[index] ?? 0;
                if (value <= 0) {
                  return null;
                }
                const top = y(base + value);
                const bottom = y(base);
                base += value;
                return (
                  <rect
                    key={each.id}
                    x={bands.center(index) - bar / 2}
                    y={top}
                    width={bar}
                    height={bottom - top}
                    fill={seriesFill(each)}
                  />
                );
              })}
            </g>
          );
        })}
        <TimeChartAxisLeft
          ticks={yTicks.map((tick) => ({ at: y(tick), label: format(tick) }))}
          x={plot.left - 18}
        />
        <TimeChartAxisBottom ticks={xTicks} y={plot.bottom} />
        {marks.map((marker) => (
          <g key={`${marker.slot}-${marker.label}`}>
            <line
              x1={bands.center(marker.slot)}
              x2={bands.center(marker.slot)}
              y1={plot.bottom}
              y2={plot.top}
              {...(marker.color === "gray"
                ? {
                    stroke: "var(--mantine-color-dimmed)",
                    strokeWidth: 1.5,
                    strokeDasharray: "6 4",
                  }
                : { stroke: `var(--mantine-color-${marker.color}-filled)`, strokeWidth: 2 })}
            />
            <text
              className={classes.markerLabel}
              x={labelCenter(bands.center(marker.slot), measureLabel(marker.label), width)}
              y={plot.top - 5}
              textAnchor="middle"
            >
              {marker.label}
            </text>
          </g>
        ))}
      </svg>
      {active !== null && (
        <ChartTooltip
          label={names[active]?.name ?? ""}
          items={items}
          at={{ x: bands.center(active), y: plot.top - TOOLTIP_OFFSET }}
          relativeTo={box}
        />
      )}
      <VisuallyHidden aria-live="polite">{said}</VisuallyHidden>
    </div>
  );
}
