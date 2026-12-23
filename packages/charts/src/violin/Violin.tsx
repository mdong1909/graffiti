import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import {
  ColumnsIcon,
  EyeIcon,
  EyeSlashIcon,
  GitDiffIcon,
  ListMagnifyingGlassIcon,
  RowsIcon,
  RulerIcon,
  TimerIcon,
  WaveSineIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardMark, ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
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
  groupPlacement,
  summaryTable,
  valueAxisSpec,
} from "../distribution/distribution.ts";
import type {
  DistributionGroup,
  DistributionScale,
  GroupOrientation,
} from "../distribution/distribution.ts";
import {
  distributionSampleRange,
  distributionSpace,
  distributionValueDomain,
} from "../distribution/distributionScale.ts";
import { GroupChart } from "../distribution/GroupChart.tsx";
import { boxSummary, densityAt, quantile, sortedSample } from "../distribution/stats.ts";
import type { BoxSummary } from "../distribution/stats.ts";
import { valueExtent } from "../scale.ts";
import { violinGroupOf, violinId, violinShape } from "./violin.ts";
import type { ViolinDatum, ViolinShape, ViolinSide } from "./violin.ts";
import { insideViolin, traceViolin } from "./violinTrace.ts";

/** One of the two samples a split violin compares: its name, the id linked charts know it by, and its color. */
export interface ViolinSplitSide {
  readonly id?: string | undefined;
  readonly label: string;
  readonly color?: ChartColor | undefined;
}

export type ViolinProps = ChartCardOrLabel & {
  /** One violin each, in this order. */
  groups: ReadonlyArray<DistributionGroup>;
  /**
   * Splits each violin whose group has `before`: that sample on the left half (the top of a row),
   * the group's own values on the right (the bottom). The menu turns it off and on.
   */
  split?: { readonly before: ViolinSplitSide; readonly after: ViolinSplitSide } | undefined;
  /** What one value is: "requests". */
  noun?: string | undefined;
  /** How a value reads; durations in milliseconds by default. */
  format?: ((value: number) => string) | undefined;
  /** Values the log scale marks, for units that don't step by ten. */
  ticks?: ReadonlyArray<number> | undefined;
  initialScale?: DistributionScale | undefined;
  /** Columns by default; the menu switches to rows. */
  initialOrientation?: GroupOrientation | undefined;
  /**
   * The whole chart's height, axis labels included, when its groups are columns; as rows, it's as
   * tall as its groups.
   */
  height?: number | undefined;
  /** Where a violin's menu shows its group's requests. */
  showHref?: ((group: DistributionGroup) => string) | undefined;
  /** The selected mark's id (`ViolinDatum["id"]`, a group's id for its whole violin), when you keep it. */
  selected?: string | null | undefined;
  /** The mark selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: ViolinDatum | null) => void) | undefined;
  /** Menu items for a violin or a half, beside the chart's own. */
  actions?: ((datum: ViolinDatum) => ReadonlyArray<Action>) | undefined;
};

const VIOLIN_MARK: ChartCardMark = { icon: TimerIcon, color: "teal" };

const SMOOTHING = [
  { value: 0.5, label: "Less" },
  { value: 1, label: "Default" },
  { value: 2, label: "More" },
] as const;

/** How much of its band a violin takes on each side of its center. */
const HALF_SHARE = 0.44;
const BOX_WIDTH = 6;
const MEDIAN_RADIUS = 2.5;
/** The widest a violin's half reaches in a band of `band` pixels. */
function halfWidth(band: number): number {
  return band * HALF_SHARE;
}

/** A sample's numbers and shape on a scale, or nothing for an empty one. */
function violinPart(
  side: ViolinSide,
  values: ReadonlyArray<number>,
  scale: DistributionScale,
  smoothing: number,
): Array<ViolinPart> {
  const space = distributionSpace(scale);
  const sorted = sortedSample(values, scale === "log");
  const summary = boxSummary(sorted, space);
  return summary
    ? [{ side, sorted, summary, shape: violinShape(sorted.map(space), smoothing) }]
    : [];
}

/** One half or the whole of a violin: its numbers and shape. */
interface ViolinPart {
  readonly side: ViolinSide;
  readonly sorted: Float64Array;
  readonly summary: BoxSummary;
  readonly shape: ViolinShape;
}

/**
 * The density of each group's values, mirrored into a violin with a slim box inside, as columns or
 * rows on a linear or log scale. Given `split`, each violin compares two samples, before on one
 * half and after on the other, so a release that slowed the slow requests shows as a fatter half
 * toward the tail.
 */
export function Violin({
  groups,
  split,
  noun = "requests",
  format,
  ticks,
  initialScale = "log",
  initialOrientation = "vertical",
  height,
  showHref,
  selected,
  initialSelected,
  onSelect,
  actions: ownActions,
  ...named
}: ViolinProps): ReactElement {
  const { card, label } = resolveChartCard(named, VIOLIN_MARK);
  // The after half takes the card's color unless the split names one.
  const color = card?.color ?? VIOLIN_MARK.color;
  const { region } = useTimeClock();
  const valueText = format ?? formatElapsed;
  const count = (value: number) => formatCount(value, region);
  const [scale, setScale] = useState<DistributionScale>(initialScale);
  const [orientation, setOrientation] = useState<GroupOrientation>(initialOrientation);
  const [boxes, setBoxes] = useState(true);
  const [splitting, setSplitting] = useState(split !== undefined);
  const [smoothing, setSmoothing] = useState(1);
  const place = useMemo(() => groupPlacement(orientation), [orientation]);
  const space = useMemo(() => distributionSpace(scale), [scale]);
  const colors = useMemo(() => groups.map((group, index) => groupColor(group, index)), [groups]);
  const indexes = useMemo(() => new Map(groups.map((group, index) => [group.id, index])), [groups]);
  const sideColor = (side: ViolinSide, group: number): ChartColor =>
    side === "before"
      ? (split?.before.color ?? "gray")
      : side === "after"
        ? (split?.after.color ?? color)
        : (colors[group] ?? "gray");
  const sideOf = (side: ViolinSide) => (side === "before" ? split?.before : split?.after);

  // Each group's parts: the whole violin, or its two halves when split.
  const parts = useMemo(
    () =>
      groups.map((group): ReadonlyArray<ViolinPart> =>
        splitting && split && group.before
          ? [
              ...violinPart("before", group.before, scale, smoothing),
              ...violinPart("after", group.values, scale, smoothing),
            ]
          : violinPart("both", group.values, scale, smoothing),
      ),
    [groups, scale, smoothing, splitting, split],
  );
  const domain = useMemo(
    () =>
      distributionValueDomain(
        ...distributionSampleRange(parts.flat().map((part) => part.sorted)),
        scale,
      ),
    [parts, scale],
  );

  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<ViolinDatum>> => {
      const marks: Array<ChartMark<ViolinDatum>> = [];
      parts.forEach((own, group) => {
        const each = groups[group];
        if (!each) {
          return;
        }
        const center = group + 0.5;
        const [, peak] = valueExtent(own, (part) => part.shape.peak);
        for (const part of own) {
          const sides = part.side === "before" ? -1 : part.side === "after" ? 1 : 0;
          const paint = sideColor(part.side, group);
          const { summary, shape } = part;
          const id = violinId(each.id, part.side);
          const datum: ViolinDatum = { id, group: each, side: part.side };
          const first = shape.at[0] ?? 0;
          const last = shape.at.at(-1) ?? first;
          marks.push({
            kind: "custom",
            id,
            datum,
            box: place.box(
              sides === 1 ? center : group,
              sides === -1 ? center : group + 1,
              first,
              last,
            ),
            draw: (ctx, t, theme) => {
              const width = halfWidth(place.band(t));
              ctx.beginPath();
              traceViolin(ctx, t, place, center, shape, width, peak, sides);
              ctx.fillStyle = theme.paint({ color: paint, part: "fill" });
              ctx.fill();
              ctx.lineWidth = 1;
              ctx.strokeStyle = theme.paint({ color: paint, part: "edge" });
              ctx.stroke();
              if (!boxes) {
                return;
              }
              if (sides === 0) {
                // A slim box: the whiskers' reach as a line, the middle half as a bar, the median a dot.
                ctx.beginPath();
                place.along(ctx, t, center, 0, space(summary.low), space(summary.high));
                ctx.strokeStyle = theme.paint({ color: paint });
                ctx.stroke();
                const box = place.rect(t, center, space(summary.q1), space(summary.q3), BOX_WIDTH);
                ctx.beginPath();
                squircle(ctx, box.x, box.y, box.w, box.h, BOX_WIDTH / 2);
                ctx.fillStyle = theme.paint({ color: paint });
                ctx.fill();
                const [mx, my] = place.at(t, center, space(summary.median));
                ctx.beginPath();
                ctx.arc(mx, my, MEDIAN_RADIUS, 0, Math.PI * 2);
                ctx.fillStyle = theme.paint("panel");
                ctx.fill();
                return;
              }
              // A half marks its median solid and its quartiles dashed, across its own width.
              const across = (value: number) => {
                const reach = (width * densityAt(shape, space(value))) / (peak || 1);
                ctx.beginPath();
                place.across(ctx, t, center, space(value), 0, sides * reach);
                ctx.stroke();
              };
              ctx.strokeStyle = theme.paint({ color: paint, part: "ink" });
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 2]);
              across(summary.q1);
              across(summary.q3);
              ctx.setLineDash([]);
              ctx.lineWidth = 2;
              across(summary.median);
            },
            hit: (px, py, t) =>
              insideViolin(t, place, center, shape, halfWidth(place.band(t)), peak, sides, px, py),
            outline: (ctx, t) =>
              traceViolin(ctx, t, place, center, shape, halfWidth(place.band(t)) + 2, peak, sides),
          });
        }
      });
      return marks;
    },
    // `sideColor` reads `split`, `color`, and `colors`.
    [parts, groups, place, space, boxes, split, color, colors],
  );

  // Where the datum's group sits in `groups`, for the parts and colors kept in that order.
  const at = (datum: ViolinDatum): number => indexes.get(datum.group.id) ?? -1;
  const partOf = (datum: ViolinDatum) => parts[at(datum)]?.find((part) => part.side === datum.side);
  const numbers = (part: ViolinPart) =>
    `${boxWords(part.summary, valueText)}, ${count(part.summary.count)} ${noun}`;
  const describe = (datum: ViolinDatum) => {
    const part = partOf(datum);
    const side = sideOf(datum.side);
    return `${datum.group.label}${datum.side === "both" ? "" : `, ${side?.label ?? ""}`}: ${
      part ? numbers(part) : `no ${noun}`
    }`;
  };

  const tooltip = (datum: ViolinDatum): ChartTip | null => {
    const own = parts[at(datum)] ?? [];
    const group = datum.group;
    if (datum.side !== "both") {
      return {
        label: group.label,
        items: own.map((part) => ({
          id: part.side,
          label: sideOf(part.side)?.label ?? "",
          value: `p50 ${valueText(part.summary.median)}`,
          color: paintCss({ color: sideColor(part.side, at(datum)) }),
          note: `p25 ${valueText(part.summary.q1)} to p75 ${valueText(part.summary.q3)}, ${count(part.summary.count)} ${noun}`,
        })),
      };
    }
    const part = own[0];
    if (!part) {
      return null;
    }
    const items: Array<ChartTooltipItem> = [
      { id: "p99", label: "p99", value: valueText(quantile(part.sorted, 0.99)) },
      { id: "p90", label: "p90", value: valueText(quantile(part.sorted, 0.9)) },
      { id: "q3", label: "p75", value: valueText(part.summary.q3) },
      {
        id: "median",
        label: "Median",
        value: valueText(part.summary.median),
        color: paintCss({ color: sideColor("both", at(datum)) }),
      },
      { id: "q1", label: "p25", value: valueText(part.summary.q1) },
      { id: "count", label: "Count", value: count(part.summary.count) },
    ];
    return { label: group.label, items };
  };

  const related = (datum: ViolinDatum) =>
    (parts[at(datum)] ?? []).map((part) => violinId(datum.group.id, part.side));

  const actions = (datum: ViolinDatum, chart: ChartMarkZoom): ReadonlyArray<Action> => {
    const group = datum.group;
    const own = parts[at(datum)] ?? [];
    const [from] = valueExtent(own, (part) => part.shape.at[0] ?? 0);
    const [, to] = valueExtent(own, (part) => part.shape.at.at(-1) ?? 0);
    return [
      ...(ownActions?.(datum) ?? []),
      zoomToAction(
        () => chart.zoomTo(place.box(at(datum), at(datum) + 1, from, to)),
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
      copyAction(
        "numbers",
        summaryTable(
          own.map((part) => ({
            label:
              part.side === "both"
                ? group.label
                : `${group.label} ${sideOf(part.side)?.label ?? ""}`,
            summary: part.summary,
          })),
        ),
      ),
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
      label: boxes ? "Hide the boxes" : "Show the boxes",
      icon: boxes ? EyeSlashIcon : EyeIcon,
      onSelect: () => setBoxes(!boxes),
    },
    ...(split
      ? [
          {
            group: "other" as const,
            label: splitting ? "Stop comparing" : `Compare with ${split.before.label}`,
            icon: GitDiffIcon,
            onSelect: () => setSplitting(!splitting),
          },
        ]
      : []),
    {
      group: "other",
      label: "Smoothing",
      icon: WaveSineIcon,
      choices: SMOOTHING.map((choice) => ({
        label: choice.label,
        icon: WaveSineIcon,
        current: smoothing === choice.value,
        onSelect: () => setSmoothing(choice.value),
      })),
    },
    copyAction(
      "as a table",
      summaryTable(
        groups.flatMap((group, index) =>
          (parts[index] ?? []).map((part) => ({
            label:
              part.side === "both"
                ? group.label
                : `${group.label} ${sideOf(part.side)?.label ?? ""}`,
            summary: part.summary,
          })),
        ),
      ),
    ),
  ];

  const summary = useMemo(() => {
    if (splitting && split) {
      const changes = groups.flatMap((group, index) => {
        const [before, after] = parts[index] ?? [];
        return before && after && after.side === "after"
          ? [{ group, ratio: after.summary.median / before.summary.median, before, after }]
          : [];
      });
      const most = [...changes].sort(
        (a, b) => Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio)),
      )[0];
      return `${groups.length} groups of ${noun}, ${split.before.label} against ${split.after.label}.${
        most
          ? ` The median moved most for ${most.group.label}: ${valueText(most.before.summary.median)} to ${valueText(most.after.summary.median)}.`
          : ""
      }`;
    }
    const medians = groups.flatMap((group, index) => {
      const part = parts[index]?.[0];
      return part ? [{ group, median: part.summary.median }] : [];
    });
    const sorted = [...medians].sort((a, b) => b.median - a.median);
    const slowest = sorted[0];
    const fastest = sorted.at(-1);
    return slowest && fastest
      ? `${groups.length} groups of ${noun}. Slowest median: ${slowest.group.label}, ${valueText(slowest.median)}. Fastest: ${fastest.group.label}, ${valueText(fastest.median)}.`
      : `No ${noun}.`;
  }, [groups, parts, splitting, split, noun, valueText]);

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      {splitting && split ? (
        <ChartLegend
          align="start"
          items={(["before", "after"] as const).map((side) => ({
            id: side,
            label: split[side].label,
            color: paintCss({ color: sideColor(side, 0) }),
          }))}
        />
      ) : null}
      <GroupChart<ViolinDatum>
        label={label}
        summary={summary}
        groups={groups}
        colors={splitting && split ? groups.map(() => null) : colors}
        orientation={orientation}
        domain={domain}
        axis={valueAxisSpec(scale, format, ticks)}
        band={56}
        height={height}
        layout={layout}
        groupOf={violinGroupOf}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={chartActions}
        related={related}
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        link={(datum) => {
          const side = sideOf(datum.side)?.id;
          return groupLink(datum.group, side ? [side] : undefined);
        }}
      />
    </ChartCardOrBare>
  );
}

export type { DistributionGroup } from "../distribution/distribution.ts";
