import { isPaletteColor, seriesSwatch } from "@graffiti/shared/theme/color.ts";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { VisuallyHidden } from "@mantine/core";
import { WarningIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { ChartTooltip } from "../../ChartTooltip.tsx";
import type { ChartTooltipItem } from "../../ChartTooltip.tsx";
import { paintCss } from "../../core/paint.ts";
import { bandScale, linearScale, spacedTicks, valueExtent } from "../../internal/scale.ts";
import { TOOLTIP_OFFSET } from "../../internal/tooltip.ts";
import { stepPoint } from "../sparkPoints.ts";
import {
  countTicks,
  labelCenter,
  markerSlots,
  plotBox,
  settleSelection,
  slotGaps,
  slotNamer,
  slotRuns,
  stackTotals,
  stretchSlots,
} from "../timeChart.ts";
import type {
  TimeChartMarker,
  TimeChartMissing,
  TimeChartSelection,
  TimeChartSeries,
  TimeChartStretch,
} from "../timeChart.ts";
import type { TimeChartProps } from "../TimeChart.tsx";
import { USUAL_PAINT, usualName } from "../usual.ts";
import {
  TimeChartAxisBottom,
  TimeChartAxisLeft,
  TimeChartGrid,
  measureLabel,
} from "./TimeChartAxis.tsx";
import { StripePattern, TimeChartUnread, TimeChartUsualBand } from "./TimeChartUsualBand.tsx";

import classes from "../TimeChart.module.css";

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
const NO_STRETCHES: ReadonlyArray<TimeChartStretch> = [];
const NOTHING_MISSING: ReadonlyArray<TimeChartMissing> = [];

/** The least room the name of an unusual stretch needs beside it, in pixels. */
const UNUSUAL_NAME_WIDTH = 80;

/**
 * `TimeChart`'s plot at a measured `width`: gridlines at round counts, a stacked column per slot,
 * the times along the bottom spaced so they never touch, markers, what's usual, unusual, missing, and
 * still filling when it's told, and, for the slot under the pointer or keyboard focus, a band behind
 * its column and a card listing every series there.
 */
export function TimeChartPlot({
  from,
  step,
  series,
  markers = NO_MARKERS,
  selection,
  onSelect,
  usual,
  unusual = NO_STRETCHES,
  missing = NOTHING_MISSING,
  filling = false,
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
  const highest = usual?.map((each) => each?.high ?? 0) ?? [];
  const yTicks = countTicks(valueExtent([...totals, ...highest])[1]);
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

  const gaps = useMemo(() => slotGaps(missing, from, step, slots), [missing, from, step, slots]);
  /** Nothing is known of what's in one, so it can't be picked. */
  const unread = (slot: number) => gaps[slot]?.whole === true;
  /** Whether a column stands for only some of its slot. */
  const partly = (slot: number) =>
    (gaps[slot] !== null && !unread(slot)) || (filling && slot === slots - 1);
  const stripes = useId();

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
    if (drag && index !== null && index !== drag.to && !unread(index)) {
      setDrag({ from: drag.from, to: index });
    }
  };
  const press = (event: PointerEvent<SVGSVGElement>) => {
    const index = slotAt(event);
    setActive(index);
    if (onSelect && index !== null && !unread(index)) {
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

  const items = active === null ? [] : slotItems(active);
  function slotItems(slot: number): Array<ChartTooltipItem> {
    const gap = gaps[slot];
    const range = usual?.[slot];
    return [
      ...(unread(slot)
        ? []
        : series.map((each) => ({
            id: `series:${each.id}`,
            label: each.label,
            color: seriesFill(each),
            value: format(each.values[slot] ?? 0),
          }))),
      ...(range
        ? [
            {
              id: "usual",
              label: usualName(),
              color: paintCss(USUAL_PAINT),
              value:
                format(range.low) === format(range.high)
                  ? format(range.low)
                  : fbs(
                      [
                        fbs.param("low", format(range.low)),
                        " to ",
                        fbs.param("high", format(range.high)),
                      ],
                      "In a chart's tooltip: the least and the most that's usual at that time",
                    ),
            },
          ]
        : []),
      ...(gap ? [{ id: "missing", label: gap.why }] : []),
      ...(filling && slot === slots - 1
        ? [
            {
              id: "filling",
              label: fbs(
                "Still arriving",
                "In a chart's tooltip, for the latest stretch of time, which isn't over",
              ),
            },
          ]
        : []),
    ];
  }
  const said =
    active === null
      ? ""
      : [
          names[active]?.name,
          ...items.map((item) =>
            item.value === undefined ? item.label : `${item.label} ${item.value}`,
          ),
        ].join(", ");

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
        {missing.length > 0 || filling ? (
          <defs>
            <StripePattern id={`${stripes}-unread`} stroke={paintCss("text")} />
            <StripePattern id={`${stripes}-partly`} stroke="var(--mantine-color-body)" />
          </defs>
        ) : null}
        {unusual.map((stretch) => {
          const covers = stretchSlots(stretch, from, step, slots);
          return covers ? (
            <rect
              key={stretch.from}
              data-unusual=""
              x={bands.start(covers.from)}
              y={plot.top}
              width={(covers.to - covers.from + 1) * bands.band}
              height={plot.bottom - plot.top}
              fill={paintCss({ color: "orange" })}
              opacity={0.14}
            />
          ) : null;
        })}
        {slotRuns(slots, unread).map((run) => (
          <TimeChartUnread
            key={run.from}
            {...run}
            bands={bands}
            plot={plot}
            stripes={`url(#${stripes}-unread)`}
          />
        ))}
        <TimeChartGrid ys={yTicks.map(y)} left={plot.left} right={plot.right} />
        {usual ? <TimeChartUsualBand usual={usual} bands={bands} y={y} /> : null}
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
                const box = {
                  x: bands.center(index) - bar / 2,
                  y: top,
                  width: bar,
                  height: y(base) - top,
                };
                base += value;
                return partly(index) ? (
                  <g key={each.id} data-partly="" opacity={0.55}>
                    <rect {...box} fill={seriesFill(each)} />
                    <rect {...box} fill={`url(#${stripes}-partly)`} />
                  </g>
                ) : (
                  <rect key={each.id} {...box} fill={seriesFill(each)} />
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
                : { stroke: paintCss({ color: marker.color, part: "line" }), strokeWidth: 2 })}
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
      {unusual.map((stretch) => {
        const covers = stretchSlots(stretch, from, step, slots);
        if (!covers) {
          return null;
        }
        const left = bands.start(covers.from);
        const right = bands.start(covers.to) + bands.band;
        // Beside the stretch, on whichever side has room.
        const after = right + UNUSUAL_NAME_WIDTH <= width;
        return (
          <span
            key={stretch.from}
            className={classes.unusual}
            style={{
              top: plot.top + 4,
              ...(after ? { left: right + 6 } : { right: width - left + 6 }),
            }}
          >
            <WarningIcon size={14} weight="fill" />
            {fbs("Unusual", "Beside a stretch of a chart that's far from what's usual")}
          </span>
        );
      })}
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
