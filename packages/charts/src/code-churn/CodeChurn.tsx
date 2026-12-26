import "@mantine/core/styles/Breadcrumbs.layer.css";
import { dateText, timeRangeLabel } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Breadcrumbs, Group, Stack, Text } from "@mantine/core";
import {
  ArrowUpIcon,
  CaretRightIcon,
  ChartLineIcon,
  CopyIcon,
  FolderOpenIcon,
  PercentIcon,
  StackIcon,
  WavesIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction } from "../core/actions.ts";
import { VALUE_TICK_GAP, linearTicks, roundTop } from "../core/axes.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartPointer, ChartTip } from "../core/Chart.tsx";
import { formatCount, formatPercent } from "../core/format.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { crosshairMark } from "../core/internal/crosshair.ts";
import { markId } from "../core/internal/markId.ts";
import { ChartLinkSource, timeLink, useChartLink } from "../core/link.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { paintCss, chartSeriesColor } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { TimeRange } from "../core/time.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { valueExtent } from "../internal/scale.ts";
import type { ChartInterval } from "../internal/scale.ts";
import { stackBands } from "../internal/stack.ts";
import type { StackBand } from "../internal/stack.ts";
import { pointAt } from "../lines-and-areas/series.ts";
import {
  CHURN_OTHER,
  ageSeries,
  ageShares,
  churnFolderOf,
  churnSeries,
  churnTrail,
  measureChurn,
} from "./churn.ts";
import type { ChurnFolder, ChurnMeasured, ChurnSeries } from "./churn.ts";

export type { ChurnFolder } from "./churn.ts";

/** A period the age chart sorts lines into by when they were last changed: "2025 Q3". */
export interface ChurnPeriod {
  readonly id: string;
  readonly label: string;
}

type ChurnShape = "stacked" | "stream";

/** What the churn plot's pointer can be on: a week, or a folder's band. */
type ChurnDatum =
  | { readonly kind: "week"; readonly index: number }
  | { readonly kind: "series"; readonly series: ChurnSeries };

/** What the age plot's pointer can be on: a week, or a period's band. */
type AgeDatum =
  | { readonly kind: "week"; readonly index: number }
  | { readonly kind: "period"; readonly period: number };

/** The most folders stacked before the smallest go into one band. */
const MAX_SERIES = 8;

/** A series' paint: the series colors in rank order, and gray for the folders added up as Other. */
function seriesPaint(series: ChurnSeries, index: number): ChartPaint {
  return series.id === CHURN_OTHER ? { color: "gray" } : { color: chartSeriesColor(index) };
}

/** How tall the churn and age plots are, in pixels. */
const CHURN_HEIGHT = 190;
const AGE_HEIGHT = 152;

/** A period's paint: one hue from faint (changed lately) to strong (the oldest code). */
function periodPaint(period: number, periods: number): ChartPaint {
  return { heat: (periods - period) / periods };
}

/**
 * A repository's churn, named by a `card` (a waves mark, teal, unless the card names another) or by
 * a `label` alone, drawn bare.
 */
export type CodeChurnProps = CodeChurnOwnProps & ChartCardOrLabel;

interface CodeChurnOwnProps {
  root: ChurnFolder;
  /** When the first week starts, and how long a week is, in milliseconds. */
  start: number;
  step: number;
  /** The periods each folder's `age` counts lines by, oldest first. */
  periods: ReadonlyArray<ChurnPeriod>;
  /** What a line count reads as in the legend and tooltips; `formatCount` by default. */
  format?: ((value: number) => string) | undefined;
  /** A folder's own actions for its band's menu, like opening it on the code host. */
  actions?: ((folder: ChurnFolder) => ReadonlyArray<Action>) | undefined;
  /** The folder it opens at; the root by default. */
  initialFolder?: string | undefined;
  /**
   * The picked folder's id (its path), when the page keeps it; the chart keeps its own otherwise.
   * Picking a folder with folders inside opens it instead.
   */
  selected?: string | null | undefined;
  /** The folder picked to start with. */
  initialSelected?: string | null | undefined;
  onSelect?: ((folder: ChurnFolder | null) => void) | undefined;
}

/**
 * Where a repository changes and how old its code is, week by week: lines changed per folder as
 * stacked areas or a stream, and over them the folder's lines by the period they were last
 * changed, as bands from the newest to the oldest. Click a folder's band to open it, and the
 * breadcrumbs to go back. Inside a `ChartLink`, picking a file or folder in a `Treemap` with the
 * same paths opens its folder here.
 */
export function CodeChurn(props: CodeChurnProps): ReactElement {
  const byId = useMemo(() => measureChurn(props.root), [props.root]);
  const weeks = byId.get(props.root.id)?.churn.length ?? 0;
  const full = useMemo(
    () => ({ from: props.start, to: props.start + Math.max(1, weeks - 1) * props.step }),
    [props.start, props.step, weeks],
  );
  return (
    <TimeScope full={full}>
      <CodeChurnCharts {...props} byId={byId} full={full} weeks={weeks} />
    </TimeScope>
  );
}

function CodeChurnCharts({
  root,
  start,
  step,
  periods,
  format,
  actions: folderActions,
  initialFolder,
  selected,
  initialSelected = null,
  onSelect,
  byId,
  full,
  weeks,
  ...props
}: CodeChurnProps & {
  byId: ReadonlyMap<string, ChurnMeasured>;
  full: TimeRange;
  weeks: number;
}): ReactElement {
  const clock = useTimeClock();
  const amount = useCallback(
    (value: number) => format?.(value) ?? formatCount(value, clock.region),
    [format, clock.region],
  );
  const link = useChartLink();
  const [at, setAt] = useState(initialFolder ?? root.id);
  const [shape, setShape] = useState<ChurnShape>("stacked");
  const [shares, setShares] = useState(false);
  const named = resolveChartCard(props, { icon: WavesIcon, color: "teal" });
  const [picked, setPicked] = useChartSelection(selected, initialSelected);
  const folder = byId.get(at) ?? byId.get(root.id);

  // A file or folder another chart picked opens the folder holding it, with it picked. Its own
  // charts' picks are left alone: their onSelect already opened or picked what was clicked.
  const [seen, setSeen] = useState(link.selected);
  if (link.selected !== seen) {
    setSeen(link.selected);
    const thing = link.fromHere(link.selected) ? null : link.selected;
    const holder = thing?.kind === "file" ? churnFolderOf(byId, thing.id) : null;
    if (holder) {
      const parent = holder.children.length > 0 ? holder : (holder.parent ?? holder);
      setAt(parent.folder.id);
      setPicked(holder === parent ? null : holder.folder.id);
    }
  }

  const series = useMemo(() => (folder ? churnSeries(folder, MAX_SERIES) : []), [folder]);
  const bands = useMemo(() => stackBands(series, shape), [series, shape]);
  const stream = shape === "stream";
  const churnMax = useMemo(
    () => Math.max(1, valueExtent(folder?.churn ?? [], (value) => (stream ? value / 2 : value))[1]),
    [folder, stream],
  );
  const churnTop = roundTop(churnMax * 1.15, 8);
  const churnTicks = useMemo(
    () => linearTicks([0, churnTop], CHURN_HEIGHT, VALUE_TICK_GAP),
    [churnTop],
  );

  const age = useMemo(
    () => (folder ? (shares ? ageShares(folder.age) : folder.age) : []),
    [folder, shares],
  );
  const ageBands = useMemo(
    () => [...stackBands(ageSeries(age, periods.length), "stacked").values()],
    [age, periods.length],
  );
  const ageMax = Math.max(1, valueExtent(ageBands.flat(), ([, top]) => top)[1]);
  const ageTop = shares ? 1 : roundTop(ageMax * 1.15, 8);
  const ageTicks = useMemo(() => linearTicks([0, ageTop], AGE_HEIGHT, VALUE_TICK_GAP), [ageTop]);

  const weekAt = (index: number) => start + index * step;
  const weekLabel = (index: number) => `Week of ${dateText(weekAt(index), clock)}`;
  const weekUnder = (under: ChartPointer | null) =>
    under ? pointAt(under.x, start, step, weeks) : null;
  const percent = (share: number) => formatPercent(share, clock.region);
  const ageValue = (value: number) => (shares ? percent(value) : amount(value));

  // Pointing anywhere, and the keys, read a week.
  const weekMarks = useCallback(
    <D,>(y: ChartInterval, datum: (index: number) => D): ChartMark<D> =>
      crosshairMark({
        steps: Array.from({ length: weeks }, (_, index) => ({
          at: start + index * step,
          id: `week:${index}`,
          datum: datum(index),
        })),
        y,
      }),
    [weeks, start, step],
  );
  const bandMarks = useCallback(
    <D,>(
      band: StackBand,
      id: string,
      datum: D,
      paint: ChartPaint,
      look: { readonly fill: number; readonly edge: ChartPaint },
    ): Array<ChartMark<D>> => {
      const tops = band.map(([, top], index) => [weekAt(index), top] as const);
      const bottoms = band.map(([bottom], index) => [weekAt(index), bottom] as const);
      return [
        {
          kind: "path",
          id,
          datum,
          points: tops,
          curve: "monotone",
          close: { along: bottoms },
          fill: paint,
          opacity: look.fill,
        },
        {
          kind: "path",
          points: tops,
          curve: "monotone",
          stroke: look.edge,
          lineWidth: 1,
          fades: false,
        },
      ];
    },
    // `weekAt` reads only `start` and `step`.
    [start, step],
  );

  const churnLayout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<ChurnDatum>> => [
      weekMarks<ChurnDatum>([stream ? -churnTop : 0, churnTop], (index) => ({
        kind: "week",
        index,
      })),
      ...series.flatMap((each, index) =>
        bandMarks<ChurnDatum>(
          bands.get(each.id) ?? [],
          `series:${each.id}`,
          { kind: "series", series: each },
          seriesPaint(each, index),
          { fill: each.folder?.folder.id === picked ? 0.95 : 0.72, edge: seriesPaint(each, index) },
        ),
      ),
    ],
    [weekMarks, stream, churnTop, series, bands, bandMarks, picked],
  );

  const ageLayout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<AgeDatum>> => [
      weekMarks<AgeDatum>([0, ageTop], (index) => ({ kind: "week", index })),
      ...ageBands.flatMap((band, period) =>
        bandMarks<AgeDatum>(
          band,
          `period:${period}`,
          { kind: "period", period },
          periodPaint(period, periods.length),
          // Heat steps are opaque, with the panel between them so neighbors stay apart.
          { fill: 1, edge: "panel" },
        ),
      ),
    ],
    [weekMarks, ageTop, ageBands, bandMarks, periods.length],
  );

  const open = (measured: ChurnMeasured | null | undefined) => {
    if (measured && measured.children.length > 0) {
      setAt(measured.folder.id);
      setPicked(null);
      return true;
    }
    return false;
  };
  const up = folder?.parent ?? null;

  const churnItems = (index: number): Array<ChartTooltipItem> => [
    ...series
      .map((each, rank) => ({
        id: each.id,
        label: each.label,
        value: amount(each.values[index] ?? 0),
        color: paintCss(seriesPaint(each, rank)),
      }))
      .toReversed(),
    ...(series.length > 1
      ? [{ id: "total", label: "Total", value: amount(folder?.churn[index] ?? 0) }]
      : []),
  ];
  const ageItems = (index: number): Array<ChartTooltipItem> =>
    periods
      .map((period, at) => ({
        id: period.id,
        label: period.label,
        value: ageValue(age[index]?.[at] ?? 0),
        color: paintCss(periodPaint(at, periods.length)),
      }))
      .toReversed();

  const churnTip = (datum: ChurnDatum, under: ChartPointer | null): ChartTip | null => {
    const index = datum.kind === "week" ? datum.index : weekUnder(under);
    if (index === null) {
      return null;
    }
    if (datum.kind === "series") {
      const total = folder?.churn[index] ?? 0;
      const value = datum.series.values[index] ?? 0;
      return {
        label: `${datum.series.label}, week of ${dateText(weekAt(index), clock)}`,
        items: [
          { id: "lines", label: "Lines changed", value: amount(value) },
          {
            id: "share",
            label: `Share of ${folder?.folder.name ?? ""}`,
            value: percent(total > 0 ? value / total : 0),
          },
          { id: "all", label: "Over every week", value: amount(datum.series.total) },
        ],
      };
    }
    return { label: weekLabel(index), items: churnItems(index) };
  };
  const ageTip = (datum: AgeDatum, under: ChartPointer | null): ChartTip | null => {
    const index = datum.kind === "week" ? datum.index : weekUnder(under);
    if (index === null) {
      return null;
    }
    if (datum.kind === "period") {
      const lines = folder?.age[index] ?? [];
      const total = lines.reduce((sum, value) => sum + value, 0);
      const value = lines[datum.period] ?? 0;
      return {
        label: `Last changed in ${periods[datum.period]?.label ?? ""}`,
        items: [
          { id: "week", label: weekLabel(index), value: amount(value) },
          {
            id: "share",
            label: `Share of ${folder?.folder.name ?? ""}`,
            value: percent(total > 0 ? value / total : 0),
          },
        ],
      };
    }
    return { label: `${weekLabel(index)}, by when last changed`, items: ageItems(index) };
  };

  const folderMenu = (each: ChurnSeries): ReadonlyArray<Action> => [
    ...(each.folder && each.folder.children.length > 0
      ? [
          {
            group: "primary" as const,
            label: `Open ${each.label}`,
            icon: FolderOpenIcon,
            onSelect: () => open(each.folder),
          },
        ]
      : []),
    ...(each.folder ? (folderActions?.(each.folder.folder) ?? []) : []),
    ...(each.folder ? [copyAction("path", each.folder.folder.id)] : []),
  ];
  const csv = [
    ["week", ...series.map((each) => each.label)].join(","),
    ...Array.from({ length: weeks }, (_, index) =>
      [
        new Date(weekAt(index)).toISOString().slice(0, 10),
        ...series.map((each) => each.values[index] ?? 0),
      ].join(","),
    ),
  ].join("\n");
  const chartActions = (): ReadonlyArray<Action> => [
    ...(up
      ? [
          {
            group: "primary" as const,
            label: `Go up to ${up.folder.name}`,
            icon: ArrowUpIcon,
            onSelect: () => open(up),
          },
        ]
      : []),
    {
      group: "other",
      label: stream ? "Draw churn as stacked areas" : "Draw churn as a stream",
      icon: stream ? StackIcon : WavesIcon,
      onSelect: () => setShape(stream ? "stacked" : "stream"),
    },
    {
      group: "other",
      label: shares ? "Show code age in lines" : "Show code age as shares",
      icon: shares ? ChartLineIcon : PercentIcon,
      onSelect: () => setShares(!shares),
    },
    { group: "copy", label: "Copy churn as CSV", icon: CopyIcon, copy: csv },
  ];

  const busiest = (folder?.churn ?? []).reduce(
    (best, value, index, all) => (value > (all[best] ?? 0) ? index : best),
    0,
  );
  const range = timeRangeLabel(full.from, full.to, clock);
  const name = folder?.folder.name ?? "";
  const churnSummary = `Lines changed a week in ${name}, by folder, ${range}. ${
    series[0] ? `${series[0].label} changed most, ${amount(series[0].total)} lines. ` : ""
  }Busiest week: ${dateText(weekAt(busiest), clock)}, ${amount(folder?.churn[busiest] ?? 0)} lines.`;
  const lastAge = folder?.age.at(-1) ?? [];
  const lastTotal = lastAge.reduce((sum, value) => sum + value, 0);
  const share = (period: number) => percent(lastTotal > 0 ? (lastAge[period] ?? 0) / lastTotal : 0);
  const ageSummary = `${amount(lastTotal)} lines in ${name} now, by when each was last changed: ${share(
    periods.length - 1,
  )} in ${periods.at(-1)?.label ?? ""}, ${share(0)} in ${periods[0]?.label ?? ""}.`;

  const linkFor = (each: ChurnSeries): LinkedThing => ({
    kind: "file",
    id: each.folder?.folder.id ?? `${folder?.folder.id ?? ""}/${CHURN_OTHER}`,
    label: each.folder?.folder.id ?? each.label,
  });
  const trail = folder ? churnTrail(folder) : [];

  return (
    <ChartLinkSource source={link.source}>
      <ChartCardOrBare card={named.card} actions={chartActions}>
        <Breadcrumbs
          component="nav"
          aria-label="Folder path"
          separator={<CaretRightIcon size={10} />}
          separatorMargin={6}
        >
          {trail.map((crumb, index) =>
            index === trail.length - 1 ? (
              <Text key={crumb.folder.id} fz="xs" fw={600} ff="monospace">
                {crumb.folder.name}{" "}
                <Text span fz="xs" c="dimmed" ff="var(--mantine-font-family)">
                  {amount(crumb.total)} lines changed
                </Text>
              </Text>
            ) : (
              <Anchor
                key={crumb.folder.id}
                component="button"
                fz="xs"
                ff="monospace"
                onClick={() => open(crumb)}
              >
                {crumb.folder.name}
              </Anchor>
            ),
          )}
        </Breadcrumbs>
        <Stack gap={6}>
          <Text fz="xs" c="dimmed">
            Lines changed a week
          </Text>
          <Chart<ChurnDatum>
            label={`Lines changed a week in ${name}, by folder`}
            summary={churnSummary}
            height={CHURN_HEIGHT}
            x={{ domain: [full.from, full.to], spec: { type: "time" }, zoom: true, grid: true }}
            // Each gridline's value at the left, over the bands, so a band never crosses one out.
            y={{
              domain: stream ? [-churnTop, churnTop] : [0, churnTop],
              spec: { type: "linear", ticks: churnTicks, format: amount },
              grid: true,
              labels: stream ? undefined : "inside",
            }}
            layout={churnLayout}
            describe={(datum) =>
              datum.kind === "week"
                ? `${weekLabel(datum.index)}: ${churnItems(datum.index)
                    .map((item) => `${item.label} ${item.value ?? ""}`)
                    .join(", ")}`
                : `${datum.series.label}, ${amount(datum.series.total)} lines changed`
            }
            tooltip={churnTip}
            actions={(datum) => (datum.kind === "series" ? folderMenu(datum.series) : [])}
            chartActions={chartActions}
            selected={picked ? `series:${picked}` : null}
            onSelect={(datum) => {
              if (datum?.kind === "series") {
                if (!open(datum.series.folder)) {
                  setPicked(datum.series.folder?.folder.id ?? null);
                  onSelect?.(datum.series.folder?.folder ?? null);
                }
              } else {
                setPicked(null);
                onSelect?.(null);
              }
            }}
            onActivate={(datum) => {
              if (datum.kind === "series") {
                open(datum.series.folder);
              }
            }}
            link={(datum) =>
              datum.kind === "series"
                ? linkFor(datum.series)
                : timeLink(weekLabel(datum.index), {
                    from: weekAt(datum.index),
                    to: weekAt(datum.index + 1),
                  })
            }
          />
          <ChartLegend
            align="start"
            items={series.map((each, index) => ({
              id: each.id,
              label: each.label,
              color: paintCss(seriesPaint(each, index)),
              value: amount(each.total),
            }))}
          />
        </Stack>
        <Stack gap={6}>
          <Text fz="xs" c="dimmed">
            {shares ? "Share of lines by when last changed" : "Lines by when last changed"}
          </Text>
          <Chart<AgeDatum>
            label={`Lines in ${name} by when they were last changed`}
            summary={ageSummary}
            height={AGE_HEIGHT}
            x={{
              domain: [full.from, full.to],
              spec: { type: "time" },
              zoom: true,
              grid: true,
              labels: 22,
            }}
            y={{
              domain: [0, ageTop],
              measures: "age",
              spec: { type: "linear", ticks: ageTicks, format: ageValue },
              grid: true,
              labels: "inside",
            }}
            layout={ageLayout}
            describe={(datum) =>
              datum.kind === "week"
                ? `${weekLabel(datum.index)}: ${ageItems(datum.index)
                    .map((item) => `${item.label} ${item.value ?? ""}`)
                    .join(", ")}`
                : `Last changed in ${periods[datum.period]?.label ?? ""}`
            }
            tooltip={ageTip}
            chartActions={chartActions}
            link={(datum) =>
              datum.kind === "week"
                ? timeLink(weekLabel(datum.index), {
                    from: weekAt(datum.index),
                    to: weekAt(datum.index + 1),
                  })
                : {
                    kind: "event",
                    id: markId(named.label, "age", datum.period),
                    label: periods[datum.period]?.label ?? "",
                  }
            }
          />
          <ChartLegend
            align="start"
            items={periods
              .map((period, index) => ({
                id: period.id,
                label: period.label,
                color: paintCss(periodPaint(index, periods.length)),
              }))
              .toReversed()}
          />
        </Stack>
        {picked ? (
          <Group gap={6}>
            <FolderOpenIcon size={14} />
            <Text fz="xs" ff="monospace">
              {picked}
            </Text>
            <Text fz="xs" c="dimmed">
              {amount(byId.get(picked)?.total ?? 0)} lines changed
            </Text>
          </Group>
        ) : null}
      </ChartCardOrBare>
    </ChartLinkSource>
  );
}
