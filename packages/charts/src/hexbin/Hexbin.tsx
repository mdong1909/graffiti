import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon, Anchor, Group, Text, Tooltip } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  HexagonIcon,
  MountainsIcon,
  RulerIcon,
  SelectionIcon,
  SelectionPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import { logSpace } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { HEAT_STEPS, heatStep, paintCss } from "../core/paint.ts";
import type { ChartBox, ChartMark } from "../core/scene.ts";
import type { ChartInterval } from "../scale.ts";
import { scatterValueDomain } from "../scatter/scatterLayout.ts";
import {
  columnExtent,
  contourBands,
  contourLevels,
  contourSegments,
  countInBox,
  densityExtent,
  densityGrid,
  hexAmount,
  hexAt,
  hexbin,
  hexCorners,
  hexDetail,
  hexExtent,
  hexLattice,
  robustExtent,
} from "./hexbin.ts";
import type {
  DensityFloor,
  DensityGrid,
  HexBin,
  HexBinning,
  HexbinPoints,
  HexLattice,
} from "./hexbin.ts";

export type { HexbinPoints } from "./hexbin.ts";

/** One axis: what it measures, its scale, and how a value reads. */
export interface HexbinAxis {
  /** What it measures, in a tooltip and the summary: "Latency". */
  readonly label: string;
  /** A log axis bins the log of each value, for latencies and sizes that span powers of ten. */
  readonly scale?: "linear" | "log" | undefined;
  readonly format?: ((value: number) => string) | undefined;
  /** Values a log axis marks, for units that don't step by ten: `BYTE_TICKS` for sizes. */
  readonly ticks?: ReadonlyArray<number> | undefined;
  /**
   * The lowest value it can take, like 0 for durations. The axis starts no lower, and density
   * contours reflect at it, so none spill past where no point can be.
   */
  readonly min?: number | undefined;
}

/** A hexagon someone points at: how many it holds, and the ranges it covers in each axis' units. */
export interface HexbinBin {
  /**
   * Its hexagon's id at the zoom it was binned at, as `selected` takes it; zooming bins again, so
   * the id names a hexagon only while the level of detail holds.
   */
  readonly id: string;
  readonly count: number;
  readonly x: ChartInterval;
  readonly y: ChartInterval;
  /** The box it covers in the chart's data space, for zooming to it or selecting it. */
  readonly box: ChartBox;
}

/** How the density draws: hexagons colored by count, or contours of a smoothed density. */
export type HexbinShow = "hexagons" | "contours";

export type HexbinProps = ChartCardOrLabel & {
  /** Every point, as two columns of values in each axis' own units. */
  points: HexbinPoints;
  x: HexbinAxis;
  y: HexbinAxis;
  /** What one point is, in words: "request", "job". */
  noun?: string | undefined;
  /** The chart's height in pixels, the axis labels under it included. */
  height?: number | undefined;
  /** A hexagon's radius in pixels; zooming bins again so they stay near it. */
  radius?: number | undefined;
  /** How it starts out drawn; the menu switches. */
  initialShow?: HexbinShow | undefined;
  /** Whether colors start on a log scale of counts, so sparse outskirts show beside a dense core; the menu switches. */
  initialLogColor?: boolean | undefined;
  /** A hexagon's own menu items, ahead of Zoom to this and Copy. */
  actions?: ((bin: HexbinBin) => ReadonlyArray<Action>) | undefined;
  /** The selected hexagon's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((bin: HexbinBin | null) => void) | undefined;
  /** Where a brushed region's points open together: "Show these requests". */
  regionLink?:
    | ((region: { readonly x: ChartInterval; readonly y: ChartInterval }) => {
        label: string;
        href: string;
      })
    | undefined;
};

const AXIS_LABELS = 22;
const GUTTER = 56;
/** Pixels between density samples for contours, and how many samples they're smoothed over. */
const DENSITY_CELL = 4;
const SMOOTHING = 2;
const CONTOUR_LEVELS = 7;
/** How far in it zooms: a sixty-fourth of each axis. */
const MAX_ZOOM = 64;
/** Density samples across the domain when fitting it to the contours, about one every 4 pixels. */
const OVERVIEW_DENSITY_COLUMNS = 200;
/** Hexagons across the domain for the summary's busiest bin, whatever the size. */
const OVERVIEW_COLUMNS = 40;

/** A value of a column in the axis' data space. */
function plotted(values: ArrayLike<number>, scale: HexbinAxis["scale"]): ArrayLike<number> {
  if (scale !== "log") {
    return values;
  }
  const out = new Float32Array(values.length);
  for (let index = 0; index < values.length; index += 1) {
    out[index] = logSpace(Math.max(values[index] ?? 0, 1e-9));
  }
  return out;
}

/** The plot's domain on each axis, in data space. */
interface HexbinDomain {
  readonly x: ChartInterval;
  readonly y: ChartInterval;
}

/** An axis' `min` in its data space; none on a log axis for a floor at or below zero. */
function axisFloor(axis: HexbinAxis): number | undefined {
  if (axis.min === undefined || axis.scale !== "log") {
    return axis.min;
  }
  return axis.min > 0 ? logSpace(axis.min) : undefined;
}

/**
 * A domain around an extent: whole powers of ten on a log axis, or round numbers a little past it
 * on a linear one, so what's at its ends doesn't sit on the plot's edge. Never below the floor, or
 * below zero for values that never are.
 */
function roundDomain(
  [low, high]: ChartInterval,
  scale: HexbinAxis["scale"],
  floor: number | undefined,
): ChartInterval {
  if (scale === "log") {
    const start = Math.floor(Math.max(low, floor ?? -Infinity));
    return [start, Math.max(start + 1, Math.ceil(high))];
  }
  const pad = (high - low) * 0.05;
  const lowest = floor ?? (low >= 0 ? 0 : -Infinity);
  return scatterValueDomain([Math.max(lowest, low - pad), high + pad]);
}

/**
 * An axis' domain around its values: all of them on a log axis, or all but the rarest on a linear
 * one, so a few outliers can't flatten the rest.
 */
function axisDomain(
  values: ArrayLike<number>,
  scale: HexbinAxis["scale"],
  floor: number | undefined,
): ChartInterval {
  return roundDomain(scale === "log" ? columnExtent(values) : robustExtent(values), scale, floor);
}

/**
 * The domain the faintest contour fits in, as hexagons fit the points: the density over the
 * domain of all the points, at about the resolution the plot draws it, cut at its lowest level.
 */
function contourDomain(
  columns: HexbinPoints,
  domain: HexbinDomain,
  scales: { readonly x: HexbinAxis["scale"]; readonly y: HexbinAxis["scale"] },
  floor: DensityFloor,
  log: boolean,
  height: number,
): HexbinDomain {
  const grid = densityGrid(
    columns,
    { x: domain.x[0], y: domain.y[0], w: domain.x[1] - domain.x[0], h: domain.y[1] - domain.y[0] },
    OVERVIEW_DENSITY_COLUMNS,
    Math.max(2, Math.round(height / DENSITY_CELL)),
    SMOOTHING,
    floor,
  );
  const faintest = contourLevels(grid.max, CONTOUR_LEVELS, log)[0];
  const reach = faintest === undefined ? null : densityExtent(grid, faintest);
  if (!reach) {
    return domain;
  }
  return {
    x: roundDomain([reach.x, reach.x + reach.w], scales.x, floor.x),
    y: roundDomain([reach.y, reach.y + reach.h], scales.y, floor.y),
  };
}

/** What a level of detail binned from which points, and its density once contours are asked for. */
interface HexbinCache {
  readonly key: string;
  readonly columns: HexbinPoints;
  readonly domain: ChartBox;
  readonly radius: number;
  readonly floor: DensityFloor;
  readonly binning: HexBinning;
  contours?: HexbinContours;
}

/** Contours as drawn: each level's line, and the bands between them for the fill. */
interface HexbinContours {
  readonly log: boolean;
  readonly grid: DensityGrid;
  readonly bands: Uint8Array;
  readonly lines: ReadonlyArray<{ level: number; segments: Float64Array }>;
  /** The bands painted one pixel a sample, kept until the theme changes. */
  picture?: { readonly key: string; readonly canvas: HTMLCanvasElement };
}

/** A value of an axis' data space in its own units. */
function raw(scale: HexbinAxis["scale"], value: number): number {
  return scale === "log" ? 10 ** value : value;
}

/**
 * A very dense scatter, a million points and more, binned into hexagons colored by how many each
 * holds, or drawn as contours of their density. Binning runs again as it zooms, so hexagons keep
 * their size on screen and show finer structure; it takes a few milliseconds for a million
 * points. Hover a hexagon for its count and range, and drag a box to count what's inside it.
 */
export function Hexbin({
  points,
  x,
  y,
  noun = "point",
  height = 342,
  radius = 7,
  initialShow = "hexagons",
  initialLogColor = true,
  actions: binActions,
  regionLink,
  selected,
  initialSelected,
  onSelect,
  ...props
}: HexbinProps): ReactElement {
  const named = resolveChartCard(props, { icon: HexagonIcon, color: "plum" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const nouns = `${noun}s`;
  const count = (value: number) => numbers.count(value, noun, nouns);
  const [show, setShow] = useState<HexbinShow>(initialShow);
  const [log, setLog] = useState(initialLogColor);
  const [region, setRegion] = useState<ChartBox | null>(null);

  // Columns in data space, once per set of points.
  const columns = useMemo(
    (): HexbinPoints => ({
      length: points.length,
      x: plotted(points.x, x.scale),
      y: plotted(points.y, y.scale),
    }),
    [points, x.scale, y.scale],
  );
  const xFloor = axisFloor(x);
  const yFloor = axisFloor(y);
  const floor: DensityFloor = useMemo(() => ({ x: xFloor, y: yFloor }), [xFloor, yFloor]);
  const pointsDomain = useMemo(
    () => ({
      x: axisDomain(columns.x, x.scale, floor.x),
      y: axisDomain(columns.y, y.scale, floor.y),
    }),
    [columns, x.scale, y.scale, floor],
  );
  // Contours fade out well inside the farthest points, so their domain fits the faintest one.
  const fitted = useMemo(
    () =>
      show === "contours"
        ? contourDomain(
            columns,
            pointsDomain,
            { x: x.scale, y: y.scale },
            floor,
            log,
            height - AXIS_LABELS,
          )
        : pointsDomain,
    [show, columns, pointsDomain, x.scale, y.scale, floor, log, height],
  );
  const xDomain = fitted.x;
  const yDomain = fitted.y;
  const domain: ChartBox = useMemo(
    () => ({
      x: xDomain[0],
      y: yDomain[0],
      w: xDomain[1] - xDomain[0],
      h: yDomain[1] - yDomain[0],
    }),
    [xDomain, yDomain],
  );

  const format = (axis: HexbinAxis, value: number) =>
    axis.format ? axis.format(value) : numbers.number(value, { max: 2 });
  const range = (axis: HexbinAxis, interval: ChartInterval) =>
    `${format(axis, interval[0])} to ${format(axis, interval[1])}`;

  // The last binning and density, kept by level of detail so a new color scale or a region doesn't
  // bin a million points again. New points, a new domain, or a new radius bin again.
  const cache = useRef<HexbinCache | null>(null);

  const xScale = x.scale;
  const yScale = y.scale;
  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<HexbinBin>> => {
      const detail = hexDetail(frame.view, domain, [frame.width, frame.height]);
      const key = `${detail.key}:${frame.width}:${frame.height}`;
      let kept = cache.current;
      if (
        !kept ||
        kept.key !== key ||
        kept.columns !== columns ||
        kept.domain !== domain ||
        kept.radius !== radius ||
        kept.floor !== floor
      ) {
        const lattice = hexLattice([domain.x, domain.y], detail.perPixel, radius);
        kept = {
          key,
          columns,
          domain,
          radius,
          floor,
          binning: hexbin(columns, lattice, detail.extent),
        };
        cache.current = kept;
      }
      const { binning } = kept;
      if (show === "contours" && kept.contours?.log !== log) {
        const grid = densityGrid(
          columns,
          detail.extent,
          Math.max(2, Math.round(detail.extent.w / (detail.perPixel[0] * DENSITY_CELL))),
          Math.max(2, Math.round(detail.extent.h / (detail.perPixel[1] * DENSITY_CELL))),
          SMOOTHING,
          floor,
        );
        const levels = contourLevels(grid.max, CONTOUR_LEVELS, log);
        kept.contours = {
          log,
          grid,
          bands: contourBands(grid, levels),
          lines: levels.map((level) => ({ level, segments: contourSegments(grid, level) })),
        };
      }
      const contours = show === "contours" ? (kept.contours ?? null) : null;
      const { lattice } = binning;
      const binAt = new Map(binning.bins.map((bin) => [`${bin.i}:${bin.j}`, bin]));
      const prefix = `${detail.key}:`;
      const binOf = (id: string) =>
        id.startsWith(prefix) ? binAt.get(id.slice(prefix.length)) : undefined;
      const binId = (bin: HexBin) => `${prefix}${bin.i}:${bin.j}`;
      const datumOf = (bin: HexBin): HexbinBin => {
        const box = hexExtent(lattice, bin);
        return {
          id: binId(bin),
          count: bin.count,
          box,
          x: [raw(xScale, box.x), raw(xScale, box.x + box.w)],
          y: [raw(yScale, box.y), raw(yScale, box.y + box.h)],
        };
      };
      // One mark draws every hexagon or the contours, and finds the hexagon under the pointer
      // on the lattice rather than testing one shape a bin.
      const bins: ChartMark<HexbinBin> = {
        kind: "indexed",
        layer: "back",
        box: detail.extent,
        draw: (ctx, t, theme) => {
          if (contours) {
            drawContours(ctx, contours, t, (amount) => theme.paint({ heat: amount }));
            return;
          }
          drawHexagons(ctx, binning, log, t, (step) =>
            theme.paint({ heat: step / (HEAT_STEPS - 1) }),
          );
        },
        partAt: (px, py, t) => {
          const [i, j] = hexAt(lattice, t.invertX(px), t.invertY(py));
          return binAt.has(`${i}:${j}`) ? `${prefix}${i}:${j}` : null;
        },
        datumOf: (id) => {
          const bin = binOf(id);
          return bin && datumOf(bin);
        },
        boxOf: (id) => {
          const bin = binOf(id);
          return bin ? hexExtent(lattice, bin) : null;
        },
        first: () => (binning.bins[0] ? binId(binning.bins[0]) : null),
        next: (id, direction) => {
          const from = binOf(id);
          const next = from && nearestBin(binning, from, direction);
          return next ? binId(next) : null;
        },
        each: (visit) => {
          for (const bin of binning.bins) {
            visit(binId(bin), datumOf(bin));
          }
        },
        outline: (ctx, id, t) => {
          const bin = binOf(id);
          if (!bin) {
            return;
          }
          hexCorners(lattice, bin).forEach(([x, y], index) => {
            if (index === 0) {
              ctx.moveTo(t.x(x), t.y(y));
            } else {
              ctx.lineTo(t.x(x), t.y(y));
            }
          });
          ctx.closePath();
        },
      };
      return [bins];
    },
    [columns, domain, radius, show, log, xScale, yScale, floor],
  );

  // The busiest place at a fixed, coarse size, for the summary.
  const overview = useMemo(() => {
    const perPixel = [
      domain.w / (OVERVIEW_COLUMNS * Math.sqrt(3)),
      domain.h / OVERVIEW_COLUMNS,
    ] as const;
    return hexbin(columns, hexLattice([domain.x, domain.y], perPixel, 1), domain);
  }, [columns, domain]);
  const busiest = overview.bins.reduce<(typeof overview.bins)[number] | null>(
    (best, bin) => (best === null || bin.count > best.count ? bin : best),
    null,
  );

  const picked = useMemo(() => (region ? countInBox(columns, region) : 0), [region, columns]);
  const share = (value: number) =>
    `${numbers.number((value / Math.max(1, points.length)) * 100, { max: 1 })}%`;
  const regionRanges = (box: ChartBox) => ({
    x: [raw(x.scale, box.x), raw(x.scale, box.x + box.w)] as const,
    y: [raw(y.scale, box.y), raw(y.scale, box.y + box.h)] as const,
  });

  const describe = (bin: HexbinBin) =>
    `${x.label} ${range(x, bin.x)}, ${y.label} ${range(y, bin.y)}: ${count(bin.count)}`;

  const tooltip = (bin: HexbinBin): ChartTip => ({
    label: count(bin.count),
    items: [
      { id: "x", label: x.label, value: range(x, bin.x) },
      { id: "y", label: y.label, value: range(y, bin.y) },
      { id: "share", label: "Of all", value: share(bin.count) },
    ],
  });

  const selectBox = (box: ChartBox) => setRegion(box);
  const actions = (
    bin: HexbinBin,
    chart: { zoomTo: (extent?: ChartBox) => void },
  ): ReadonlyArray<Action> => [
    ...(binActions?.(bin) ?? []),
    zoomToAction(() =>
      chart.zoomTo({
        x: bin.box.x - bin.box.w * 4,
        y: bin.box.y - bin.box.h * 4,
        w: bin.box.w * 9,
        h: bin.box.h * 9,
      }),
    ),
    {
      group: "other",
      label: "Select its area",
      icon: SelectionPlusIcon,
      onSelect: () => selectBox(bin.box),
    },
    copyAction("count", describe(bin)),
  ];

  const link = region && regionLink ? regionLink(regionRanges(region)) : null;
  const chartActions = (): ReadonlyArray<Action> => [
    ...(region
      ? [
          ...(link
            ? [
                {
                  group: "primary" as const,
                  label: link.label,
                  icon: ArrowSquareOutIcon,
                  href: link.href,
                },
              ]
            : []),
          {
            group: "other" as const,
            label: "Clear selection",
            icon: XIcon,
            onSelect: () => setRegion(null),
          },
        ]
      : []),
    {
      group: "other",
      label: show === "hexagons" ? "Show as contours" : "Show as hexagons",
      icon: show === "hexagons" ? MountainsIcon : HexagonIcon,
      onSelect: () => setShow(show === "hexagons" ? "contours" : "hexagons"),
    },
    {
      group: "other",
      label: log ? "Linear color scale" : "Log color scale",
      icon: RulerIcon,
      onSelect: () => setLog(!log),
    },
  ];

  const xExtent = columnExtent(columns.x);
  const yExtent = columnExtent(columns.y);
  const summary = `${count(points.length)}, ${x.label} from ${format(x, raw(x.scale, xExtent[0]))} to ${format(x, raw(x.scale, xExtent[1]))} and ${y.label} from ${format(y, raw(y.scale, yExtent[0]))} to ${format(y, raw(y.scale, yExtent[1]))}.${
    busiest
      ? ` Busiest near ${x.label} ${format(x, raw(x.scale, busiest.x))} and ${y.label} ${format(y, raw(y.scale, busiest.y))}.`
      : ""
  }`;

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      <ChartLegend
        align="start"
        ramp={{ scale: "heat", from: "Fewer", to: `More ${nouns}${log ? ", log scale" : ""}` }}
      />
      <Chart<HexbinBin>
        label={`${named.label}: ${count(points.length)}`}
        summary={summary}
        height={height}
        x={{
          domain: xDomain,
          spec: {
            type: x.scale ?? "linear",
            format: (value) => format(x, value),
            ticks: x.ticks,
          },
          zoom: true,
          labels: AXIS_LABELS,
          maxZoom: MAX_ZOOM,
        }}
        y={{
          domain: yDomain,
          spec: {
            type: y.scale ?? "linear",
            format: (value) => format(y, value),
            ticks: y.ticks,
          },
          zoom: true,
          labels: GUTTER,
          grid: true,
          maxZoom: MAX_ZOOM,
        }}
        layout={layout}
        detail={(view) => hexDetail(view, domain, [1, 1]).key}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={chartActions}
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        selectionFades={false}
        drag="region"
        onRegion={(box) => {
          setRegion(box);
          return box ? `${count(countInBox(columns, box))} selected` : undefined;
        }}
        overlay={(ctx, t, theme) => {
          if (!region) {
            return;
          }
          const left = t.x(region.x);
          const right = t.x(region.x + region.w);
          const top = t.y(region.y + region.h);
          const bottom = t.y(region.y);
          ctx.fillStyle = theme.paint("brush");
          ctx.strokeStyle = theme.paint("focus");
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.rect(
            Math.min(left, right),
            Math.min(top, bottom),
            Math.abs(right - left),
            Math.abs(bottom - top),
          );
          ctx.fill();
          ctx.stroke();
        }}
        style={{ cursor: "crosshair" }}
      />
      {region ? (
        <Group gap={12} wrap="wrap">
          <SelectionIcon size={14} color={paintCss("focus")} />
          <Text fz="sm">
            {count(picked)}, {share(picked)}
          </Text>
          <Text fz="sm" c="dimmed">
            {x.label} {range(x, regionRanges(region).x)}, {y.label}{" "}
            {range(y, regionRanges(region).y)}
          </Text>
          {link ? (
            <Anchor href={link.href} fz="sm">
              <Group gap={4} wrap="nowrap">
                <ArrowSquareOutIcon size={14} />
                {link.label}
              </Group>
            </Anchor>
          ) : null}
          <Tooltip label="Clear selection">
            <ActionIcon
              size="sm"
              variant="subtle"
              color="gray"
              aria-label="Clear selection"
              onClick={() => setRegion(null)}
            >
              <XIcon size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      ) : null}
    </ChartCardOrBare>
  );
}

/** Pixels across a hexagon's corners, horizontally and vertically, at the current zoom. */
function hexPixels(lattice: HexLattice, t: { x(v: number): number; y(v: number): number }) {
  const across = Math.abs(t.x(lattice.x0 + lattice.dx) - t.x(lattice.x0)) / 2;
  const tall = (Math.abs(t.y(lattice.y0 + lattice.dy) - t.y(lattice.y0)) * 2) / 3;
  return { across, tall };
}

/**
 * The nearest hexagon from `from` the way the keys go, measured in hexagon steps: left and right
 * keep to a row while there's anything further along it; up and down move to the next row.
 */
function nearestBin(
  binning: HexBinning,
  from: HexBin,
  direction: "left" | "right" | "up" | "down",
): HexBin | null {
  const { dx, dy } = binning.lattice;
  let best: HexBin | null = null;
  let bestScore = Infinity;
  for (const bin of binning.bins) {
    const across = (bin.x - from.x) / dx;
    // Rows read up the screen as the data rises.
    const up = (bin.y - from.y) / dy;
    const along =
      direction === "right"
        ? across
        : direction === "left"
          ? -across
          : direction === "up"
            ? up
            : -up;
    if (along <= 0.25) {
      continue;
    }
    const aside = direction === "left" || direction === "right" ? Math.abs(up) : Math.abs(across);
    const score =
      direction === "left" || direction === "right" ? along + aside * 8 : along * 4 + aside;
    if (score < bestScore) {
      bestScore = score;
      best = bin;
    }
  }
  return best;
}

/** Every hexagon in one pass, a path per heat step, with a hairline between neighbors once they're big enough. */
function drawHexagons(
  ctx: CanvasRenderingContext2D,
  binning: HexBinning,
  log: boolean,
  t: { x(v: number): number; y(v: number): number; width: number; height: number },
  paint: (step: number) => string,
): void {
  const { across, tall } = hexPixels(binning.lattice, t);
  const gap = across > 4 ? 0.5 : 0;
  const w = Math.max(0.5, across - gap);
  const h = Math.max(0.5, tall - gap * 1.15);
  const paths = Array.from({ length: HEAT_STEPS }, () => new Path2D());
  for (const bin of binning.bins) {
    const cx = t.x(bin.x);
    const cy = t.y(bin.y);
    if (cx < -across || cx > t.width + across || cy < -tall || cy > t.height + tall) {
      continue;
    }
    const path = paths[heatStep(hexAmount(bin.count, binning.max, log))];
    if (!path) {
      continue;
    }
    path.moveTo(cx, cy - h);
    path.lineTo(cx + w, cy - h / 2);
    path.lineTo(cx + w, cy + h / 2);
    path.lineTo(cx, cy + h);
    path.lineTo(cx - w, cy + h / 2);
    path.lineTo(cx - w, cy - h / 2);
    path.closePath();
  }
  paths.forEach((path, step) => {
    if (step > 0) {
      ctx.fillStyle = paint(step);
      ctx.fill(path);
    }
  });
}

/**
 * The contours, faint to dense: the bands between them filled from a picture one pixel a sample,
 * scaled up smoothly, then each level's line in its heat step over them.
 */
function drawContours(
  ctx: CanvasRenderingContext2D,
  contours: HexbinContours,
  t: { x(v: number): number; y(v: number): number },
  paint: (amount: number) => string,
): void {
  const { grid, bands, lines } = contours;
  const key = lines.map((_, index) => paint((index + 1) / lines.length)).join();
  if (contours.picture?.key !== key) {
    const canvas = document.createElement("canvas");
    canvas.width = grid.columns;
    canvas.height = grid.rows;
    const picture = canvas.getContext("2d");
    if (picture) {
      for (let row = 0; row < grid.rows; row += 1) {
        // Runs of one band along a row, drawn as one rect; the picture's top row is the grid's last.
        let start = 0;
        for (let column = 1; column <= grid.columns; column += 1) {
          const band = bands[row * grid.columns + start] ?? 0;
          if (column < grid.columns && (bands[row * grid.columns + column] ?? 0) === band) {
            continue;
          }
          if (band > 0) {
            picture.fillStyle = paint(band / lines.length);
            picture.fillRect(start, grid.rows - 1 - row, column - start, 1);
          }
          start = column;
        }
      }
    }
    contours.picture = { key, canvas };
  }
  const left = t.x(grid.x0 - grid.cellW / 2);
  const right = t.x(grid.x0 + (grid.columns - 0.5) * grid.cellW);
  const top = t.y(grid.y0 + (grid.rows - 0.5) * grid.cellH);
  const bottom = t.y(grid.y0 - grid.cellH / 2);
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(contours.picture.canvas, left, top, right - left, bottom - top);
  ctx.restore();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  lines.forEach(({ segments }, index) => {
    const amount = (index + 1) / lines.length;
    ctx.strokeStyle = paint(amount);
    ctx.lineWidth = index === lines.length - 1 ? 1.75 : 1.25;
    ctx.beginPath();
    for (let at = 0; at < segments.length; at += 4) {
      ctx.moveTo(t.x(segments[at] ?? 0), t.y(segments[at + 1] ?? 0));
      ctx.lineTo(t.x(segments[at + 2] ?? 0), t.y(segments[at + 3] ?? 0));
    }
    ctx.stroke();
  });
}
