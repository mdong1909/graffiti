import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Text } from "@mantine/core";
import {
  ColumnsIcon,
  EyeIcon,
  EyeSlashIcon,
  ListMagnifyingGlassIcon,
  ListNumbersIcon,
  RowsIcon,
  RulerIcon,
  SortAscendingIcon,
  SortDescendingIcon,
  ArrowsDownUpIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import type { ChartFrame, ChartMarkZoom, ChartTip } from "../core/Chart.tsx";
import { squircle } from "../core/draw.ts";
import { formatCount, formatElapsed } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import {
  boxWords,
  groupColor,
  groupLink,
  groupOrder,
  groupPlacement,
  summaryTable,
  valueAxisSpec,
} from "../distribution/distribution.ts";
import type {
  DistributionGroup,
  DistributionScale,
  GroupOrientation,
  GroupSort,
} from "../distribution/distribution.ts";
import {
  distributionSampleRange,
  distributionSpace,
  distributionValueDomain,
} from "../distribution/distributionScale.ts";
import { GroupChart } from "../distribution/GroupChart.tsx";
import { boxSummary, percentileName, shareAtOrUnder, sortedSample } from "../distribution/stats.ts";
import { valueExtent } from "../scale.ts";
import { boxGroupOf, boxStep, outlierId, outlierOffset } from "./boxPlot.ts";
import type { BoxPlotDatum } from "./boxPlot.ts";

export type BoxPlotProps = ChartCardOrLabel & {
  /** One box each, in this order until the menu sorts them. */
  groups: ReadonlyArray<DistributionGroup>;
  /** What one value is: "requests". */
  noun?: string | undefined;
  /** How a value reads; durations in milliseconds by default. */
  format?: ((value: number) => string) | undefined;
  /** Values the log scale marks, for units that don't step by ten. */
  ticks?: ReadonlyArray<number> | undefined;
  /** Log by default, for durations; the menu switches it. */
  initialScale?: DistributionScale | undefined;
  /** Rows by default; the menu switches to columns. */
  initialOrientation?: GroupOrientation | undefined;
  /**
   * The whole chart's height, axis labels included, when its groups are columns; as rows, it's as
   * tall as its groups.
   */
  height?: number | undefined;
  /** Where a box's menu shows its group's requests. */
  showHref?: ((group: DistributionGroup) => string) | undefined;
  /** The selected mark's id (`BoxPlotDatum["id"]`, a group's id for its box), when you keep it. */
  selected?: string | null | undefined;
  /** The mark selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: BoxPlotDatum | null) => void) | undefined;
  /** Menu items for a box or an outlier, beside the chart's own. */
  actions?: ((datum: BoxPlotDatum) => ReadonlyArray<Action>) | undefined;
};

const SORTS = [
  { value: "given", label: "As given", icon: ListNumbersIcon },
  { value: "slowest", label: "Slowest first", icon: SortDescendingIcon },
  { value: "fastest", label: "Fastest first", icon: SortAscendingIcon },
] as const satisfies ReadonlyArray<{ value: GroupSort; label: string; icon: Icon }>;

/** The box's thickness in pixels, and the most it takes of its band. */
const BOX_THICKNESS = 16;
const BOX_SHARE = 0.5;
const OUTLIER_RADIUS = 2.5;
/** The box's thickness for a band of `band` pixels. */
function thickness(band: number): number {
  return Math.min(BOX_THICKNESS, band * BOX_SHARE);
}

/** "requests" as a tooltip's label: "Requests". */
function sentenceCase(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/**
 * A box per group: the middle half of its values as the box, the median across it, whiskers out to
 * the last values within 1.5 IQR, and the rest as dots, as rows or columns on a linear or log
 * scale. Hover reads the five numbers and the count; the menu switches the layout, the scale, the
 * outliers, and the order.
 */
export function BoxPlot({
  groups,
  noun = "requests",
  format,
  ticks,
  initialScale = "log",
  initialOrientation = "horizontal",
  height,
  showHref,
  selected: selectedProp,
  initialSelected,
  onSelect,
  actions: ownActions,
  ...named
}: BoxPlotProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: TimerIcon, color: "teal" });
  const { region } = useTimeClock();
  const valueText = format ?? formatElapsed;
  const [scale, setScale] = useState<DistributionScale>(initialScale);
  const [orientation, setOrientation] = useState<GroupOrientation>(initialOrientation);
  const [outliersShown, setOutliersShown] = useState(true);
  const [sort, setSort] = useState<GroupSort>("given");
  const [ownSelected, setSelected] = useState<string | null>(initialSelected ?? null);
  const selected = selectedProp !== undefined ? selectedProp : ownSelected;
  const place = useMemo(() => groupPlacement(orientation), [orientation]);
  const space = useMemo(() => distributionSpace(scale), [scale]);

  const samples = useMemo(
    () => groups.map((group) => sortedSample(group.values, scale === "log")),
    [groups, scale],
  );
  const summaries = useMemo(
    () => samples.map((sorted) => boxSummary(sorted, distributionSpace(scale))),
    [samples, scale],
  );
  const colors = useMemo(() => groups.map((group, index) => groupColor(group, index)), [groups]);
  const ids = useMemo(() => groups.map((group) => group.id), [groups]);
  const indexes = useMemo(() => new Map(ids.map((id, index) => [id, index])), [ids]);
  const order = useMemo(
    () =>
      groupOrder(
        summaries.map((summary) => summary?.median ?? 0),
        sort,
      ),
    [summaries, sort],
  );
  const domain = useMemo(() => {
    if (outliersShown) {
      return distributionValueDomain(...distributionSampleRange(samples), scale);
    }
    const shown = summaries.filter((summary) => summary !== null);
    const [low] = valueExtent(shown, (summary) => summary.low);
    const [, high] = valueExtent(shown, (summary) => summary.high);
    return distributionValueDomain(low, high, scale);
  }, [outliersShown, samples, summaries, scale]);

  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<BoxPlotDatum>> => {
      const marks: Array<ChartMark<BoxPlotDatum>> = [];
      order.forEach((group, slot) => {
        const summary = summaries[group];
        if (!summary) {
          return;
        }
        const paint: ChartColor = colors[group] ?? "gray";
        const center = slot + 0.5;
        const low = space(summary.low);
        const high = space(summary.high);
        const each = groups[group];
        if (!each) {
          return;
        }
        const id = each.id;
        marks.push({
          kind: "custom",
          id,
          datum: { kind: "box", id, group: each },
          box: place.box(slot, slot + 1, low, high),
          draw: (ctx, t, theme) => {
            const size = thickness(place.band(t));
            ctx.lineWidth = 1;
            ctx.strokeStyle = theme.paint({ color: paint });
            ctx.beginPath();
            place.along(ctx, t, center, 0, low, space(summary.q1));
            place.along(ctx, t, center, 0, space(summary.q3), high);
            place.across(ctx, t, center, low, -size / 4, size / 4);
            place.across(ctx, t, center, high, -size / 4, size / 4);
            ctx.stroke();
            const box = place.rect(t, center, space(summary.q1), space(summary.q3), size);
            ctx.beginPath();
            squircle(ctx, box.x, box.y, Math.max(1, box.w), Math.max(1, box.h), theme.radius);
            ctx.fillStyle = theme.paint({ color: paint, part: "fill" });
            ctx.fill();
            ctx.strokeStyle = theme.paint({ color: paint, part: "edge" });
            ctx.stroke();
            ctx.beginPath();
            place.across(ctx, t, center, space(summary.median), -size / 2, size / 2);
            ctx.lineWidth = 2;
            ctx.strokeStyle = theme.paint({ color: paint, part: "ink" });
            ctx.stroke();
          },
          hit: (px, py, t) => {
            const [off, v] = place.offset(t, center, px, py);
            const reach = Math.max(6, thickness(place.band(t)) * 0.75);
            const [from, to] = [Math.min(low, high), Math.max(low, high)];
            const pad = 3 / Math.abs(place.horizontal ? t.kx : t.ky);
            return Math.abs(off) <= reach && v >= from - pad && v <= to + pad;
          },
          outline: (ctx, t) => {
            const size = thickness(place.band(t)) + 6;
            const box = place.rect(t, center, low, high, size);
            squircle(ctx, box.x - 3, box.y - 3, box.w + 6, box.h + 6, 6);
          },
        });
        if (outliersShown) {
          summary.outliers.forEach((value, index) => {
            const g = center + outlierOffset(index);
            marks.push({
              kind: "point",
              id: outlierId(id, index),
              datum: { kind: "outlier", id: outlierId(id, index), group: each, index, value },
              x: place.x(g, space(value)),
              y: place.y(g, space(value)),
              r: OUTLIER_RADIUS,
              fill: { color: paint },
              opacity: 0.7,
              layer: "front",
            });
          });
        }
      });
      return marks;
    },
    [order, summaries, colors, groups, space, place, outliersShown],
  );

  const count = (value: number) => formatCount(value, region);
  // Where the datum's group sits in `groups`, for the summaries and colors kept in that order.
  const at = (datum: BoxPlotDatum): number => indexes.get(datum.group.id) ?? -1;
  const numbers = (index: number) => {
    const summary = summaries[index];
    return summary
      ? `${boxWords(summary, valueText)}, ${count(summary.count)} ${noun}${
          summary.outliers.length > 0
            ? `, ${count(summary.outliers.length)} ${summary.outliers.length === 1 ? "outlier" : "outliers"}`
            : ""
        }`
      : `no ${noun}`;
  };
  const describe = (datum: BoxPlotDatum) =>
    datum.kind === "box"
      ? `${datum.group.label}: ${numbers(at(datum))}`
      : `${datum.group.label} outlier: ${valueText(datum.value)}, ${percentileName(
          shareAtOrUnder(samples[at(datum)] ?? [], datum.value),
        )}`;

  const tooltip = (datum: BoxPlotDatum): ChartTip | null => {
    const group = datum.group;
    const summary = summaries[at(datum)];
    if (!summary) {
      return null;
    }
    const swatch = paintCss({ color: colors[at(datum)] ?? "gray" });
    if (datum.kind === "outlier") {
      return {
        label: group.label,
        items: [
          { id: "value", label: "Outlier", value: valueText(datum.value), color: swatch },
          {
            id: "rank",
            label: "Percentile",
            value: percentileName(shareAtOrUnder(samples[at(datum)] ?? [], datum.value)),
          },
        ],
      };
    }
    const items: Array<ChartTooltipItem> = [
      { id: "max", label: "Max", value: valueText(summary.max) },
      { id: "q3", label: "p75", value: valueText(summary.q3) },
      { id: "median", label: "Median", value: valueText(summary.median), color: swatch },
      { id: "q1", label: "p25", value: valueText(summary.q1) },
      { id: "min", label: "Min", value: valueText(summary.min) },
      { id: "count", label: sentenceCase(noun), value: count(summary.count) },
    ];
    if (summary.outliers.length > 0) {
      items.push({ id: "outliers", label: "Outliers", value: count(summary.outliers.length) });
    }
    return { label: group.label, items };
  };

  const related = (datum: BoxPlotDatum) => [
    datum.group.id,
    ...(outliersShown
      ? (summaries[at(datum)]?.outliers ?? []).map((_, index) => outlierId(datum.group.id, index))
      : []),
  ];

  const actions = (datum: BoxPlotDatum, chart: ChartMarkZoom): ReadonlyArray<Action> => {
    const group = datum.group;
    const summary = summaries[at(datum)];
    if (!summary) {
      return [];
    }
    const slot = order.indexOf(at(datum));
    return [
      ...(ownActions?.(datum) ?? []),
      zoomToAction(
        () => chart.zoomTo(place.box(slot, slot + 1, space(summary.min), space(summary.max))),
        "Zoom to this group",
      ),
      ...(showHref
        ? [
            {
              group: "open" as const,
              label: `Show these ${noun}`,
              icon: ListMagnifyingGlassIcon,
              href: showHref(group),
            },
          ]
        : []),
      datum.kind === "outlier"
        ? copyAction("value", String(datum.value))
        : copyAction("numbers", summaryTable([{ label: group.label, summary }])),
    ];
  };

  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: orientation === "horizontal" ? "Lay out as columns" : "Lay out as rows",
      icon: orientation === "horizontal" ? ColumnsIcon : RowsIcon,
      onSelect: () => setOrientation(orientation === "horizontal" ? "vertical" : "horizontal"),
    },
    {
      group: "other",
      label: scale === "log" ? "Use a linear scale" : "Use a log scale",
      icon: RulerIcon,
      onSelect: () => setScale(scale === "log" ? "linear" : "log"),
    },
    {
      group: "other",
      label: outliersShown ? "Hide outliers" : "Show outliers",
      icon: outliersShown ? EyeSlashIcon : EyeIcon,
      onSelect: () => setOutliersShown(!outliersShown),
    },
    {
      group: "other",
      label: "Sort",
      icon: ArrowsDownUpIcon,
      choices: SORTS.map((choice) => ({
        label: choice.label,
        icon: choice.icon,
        current: sort === choice.value,
        onSelect: () => setSort(choice.value),
      })),
    },
    copyAction(
      "as a table",
      summaryTable(
        groups.map((group, index) => ({ label: group.label, summary: summaries[index] ?? null })),
      ),
    ),
  ];

  const summary = useMemo(() => {
    const known = groups.flatMap((group, index) => {
      const each = summaries[index];
      return each ? [{ group, each }] : [];
    });
    const bySlowest = [...known].sort((a, b) => b.each.median - a.each.median);
    const slowest = bySlowest[0];
    const fastest = bySlowest.at(-1);
    if (!slowest || !fastest) {
      return `No ${noun}.`;
    }
    const widest = [...known].sort(
      (a, b) => space(b.each.q3) - space(b.each.q1) - (space(a.each.q3) - space(a.each.q1)),
    )[0];
    return `${groups.length} groups of ${noun}. Slowest median: ${slowest.group.label}, ${valueText(
      slowest.each.median,
    )}. Fastest: ${fastest.group.label}, ${valueText(fastest.each.median)}.${
      widest
        ? ` Widest spread: ${widest.group.label}, p25 ${valueText(widest.each.q1)} to p75 ${valueText(widest.each.q3)}.`
        : ""
    }`;
  }, [groups, summaries, noun, valueText, space]);

  const pickedAt = selected === null ? -1 : (indexes.get(boxGroupOf(selected)) ?? -1);
  const picked = groups[pickedAt];
  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <GroupChart<BoxPlotDatum>
        label={label}
        summary={summary}
        groups={order.flatMap((index) => groups[index] ?? [])}
        colors={order.map((index) => colors[index] ?? "gray")}
        orientation={orientation}
        domain={domain}
        axis={valueAxisSpec(scale, format, ticks)}
        height={height}
        layout={layout}
        groupOf={boxGroupOf}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={chartActions}
        related={related}
        link={(datum) => groupLink(datum.group)}
        selected={selected}
        onSelect={(datum) => {
          setSelected(datum?.id ?? null);
          onSelect?.(datum);
        }}
        navigate={(datum, direction) =>
          boxStep(
            datum,
            direction,
            orientation,
            order,
            // Hidden outliers aren't marks to move to.
            outliersShown
              ? summaries
              : summaries.map((summary) => summary && { ...summary, outliers: [] }),
            ids,
          )
        }
      />
      {picked ? (
        <Text fz="xs">
          <b>{picked.label}</b>: {numbers(pickedAt)}
        </Text>
      ) : null}
    </ChartCardOrBare>
  );
}

export type { DistributionGroup } from "../distribution/distribution.ts";
