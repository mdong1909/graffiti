import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import {
  ArrowsVerticalIcon,
  EyeIcon,
  EyeSlashIcon,
  ListMagnifyingGlassIcon,
  MountainsIcon,
  RulerIcon,
  WaveSineIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import type { ChartFrame, ChartMarkZoom, ChartTip } from "../core/Chart.tsx";
import { formatCount, formatElapsed } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { ChartTransform } from "../core/transform.ts";
import {
  groupColor,
  groupLink,
  summaryTable,
  valueAxisSpec,
} from "../distribution/distribution.ts";
import type { DistributionGroup, DistributionScale } from "../distribution/distribution.ts";
import {
  distributionSampleRange,
  distributionSpace,
  distributionValueDomain,
} from "../distribution/distributionScale.ts";
import { GroupChart } from "../distribution/GroupChart.tsx";
import { boxSummary, quantile, sortedSample } from "../distribution/stats.ts";
import type { DensityCurve } from "../distribution/stats.ts";
import { densityAt } from "../distribution/stats.ts";
import { ridgeCurves, ridgeScales, ridgeStep } from "./ridgeline.ts";
import type { RidgeScaling } from "./ridgeline.ts";

export type RidgelineProps = ChartCardOrLabel & {
  /** One ridge each, top to bottom: hours, releases, regions. */
  groups: ReadonlyArray<DistributionGroup>;
  /** What one value is: "requests". */
  noun?: string | undefined;
  /** How a value reads; durations in milliseconds by default. */
  format?: ((value: number) => string) | undefined;
  /** Values the log scale marks, for units that don't step by ten. */
  ticks?: ReadonlyArray<number> | undefined;
  initialScale?: DistributionScale | undefined;
  /** Pixels per ridge's row. */
  band?: number | undefined;
  /** How many rows the tallest ridge rises, so neighbors overlap a little. */
  overlap?: number | undefined;
  /** Where a ridge's menu shows its group's requests. */
  showHref?: ((group: DistributionGroup) => string) | undefined;
  /** The selected ridge's group id, when you keep it. */
  selected?: string | null | undefined;
  /** The ridge selected to start with, by its group's id, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((group: DistributionGroup | null) => void) | undefined;
  /** Menu items for a ridge, beside the chart's own. */
  actions?: ((group: DistributionGroup) => ReadonlyArray<Action>) | undefined;
};

const SMOOTHING = [
  { value: 0.5, label: "Less" },
  { value: 1, label: "Default" },
  { value: 2, label: "More" },
] as const;

/** Traces a ridge's crest from its first point to its last in pixels, then back along its baseline. */
function traceRidge(
  ctx: CanvasRenderingContext2D,
  t: ChartTransform,
  curve: DensityCurve,
  base: number,
  rise: number,
): void {
  const count = curve.at.length;
  for (let index = 0; index < count; index += 1) {
    const x = t.x(curve.at[index] ?? 0);
    const y = t.y(base - rise * (curve.density[index] ?? 0));
    if (index === 0) {
      ctx.moveTo(x, t.y(base));
    }
    ctx.lineTo(x, y);
  }
  ctx.lineTo(t.x(curve.at[count - 1] ?? 0), t.y(base));
  ctx.closePath();
}

/**
 * Each group's density as a ridge on its own row, sharing one value axis and rising into the row
 * above, with its median marked: a day's hours or a run of releases, read top to bottom, so a
 * shift or a second mode shows as the shape changing. The menu switches the scale, scales ridges
 * to the same height or the same area, and marks the quartiles.
 */
export function Ridgeline({
  groups,
  noun = "requests",
  format,
  ticks,
  initialScale = "log",
  band = 30,
  overlap = 1.8,
  showHref,
  selected,
  initialSelected,
  onSelect,
  actions: ownActions,
  ...named
}: RidgelineProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: MountainsIcon, color: "teal" });
  const { region } = useTimeClock();
  const valueText = format ?? formatElapsed;
  const count = (value: number) => formatCount(value, region);
  const [scale, setScale] = useState<DistributionScale>(initialScale);
  const [scaling, setScaling] = useState<RidgeScaling>("height");
  const [quartiles, setQuartiles] = useState(false);
  const [smoothing, setSmoothing] = useState(1);
  const space = useMemo(() => distributionSpace(scale), [scale]);
  const colors = useMemo(() => groups.map((group, index) => groupColor(group, index)), [groups]);
  const indexes = useMemo(() => new Map(groups.map((group, index) => [group.id, index])), [groups]);

  const samples = useMemo(
    () => groups.map((group) => sortedSample(group.values, scale === "log")),
    [groups, scale],
  );
  const summaries = useMemo(
    () => samples.map((sorted) => boxSummary(sorted, distributionSpace(scale))),
    [samples, scale],
  );
  const domain = useMemo(
    () => distributionValueDomain(...distributionSampleRange(samples), scale),
    [samples, scale],
  );
  const curves = useMemo(
    () =>
      ridgeCurves(
        samples.map((sorted) => sorted.map(distributionSpace(scale))),
        domain,
        smoothing,
      ),
    [samples, domain, scale, smoothing],
  );
  const scales = useMemo(() => ridgeScales(curves, scaling), [curves, scaling]);

  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<DistributionGroup>> =>
      groups.flatMap((each, group): Array<ChartMark<DistributionGroup>> => {
        const curve = curves[group];
        const summary = summaries[group];
        if (!curve || !summary) {
          return [];
        }
        const paint = colors[group] ?? "gray";
        const base = group + 1;
        const rise = overlap * (scales[group] ?? 0);
        const crest = (v: number) => base - rise * densityAt(curve, v);
        return [
          {
            kind: "custom",
            id: each.id,
            datum: each,
            box: { x: domain[0], w: domain[1] - domain[0], y: base - overlap, h: overlap },
            draw: (ctx, t, theme) => {
              ctx.beginPath();
              traceRidge(ctx, t, curve, base, rise);
              ctx.fillStyle = theme.paint({ color: paint, part: "fill" });
              ctx.fill();
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = theme.paint({ color: paint });
              ctx.stroke();
              // The median from the baseline up to the crest, and the quartiles dashed.
              const mark = (value: number, width: number) => {
                const v = space(value);
                ctx.beginPath();
                ctx.moveTo(t.x(v), t.y(base));
                ctx.lineTo(t.x(v), t.y(crest(v)));
                ctx.lineWidth = width;
                ctx.stroke();
              };
              ctx.strokeStyle = theme.paint({ color: paint, part: "ink" });
              if (quartiles) {
                ctx.setLineDash([3, 2]);
                mark(summary.q1, 1);
                mark(summary.q3, 1);
                ctx.setLineDash([]);
              }
              mark(summary.median, 2);
            },
            hit: (px, py, t) => {
              const v = t.invertX(px);
              const y = t.invertY(py);
              return y <= base && y >= Math.min(crest(v), base - 0.35);
            },
            outline: (ctx, t) => traceRidge(ctx, t, curve, base, rise),
          },
        ];
      }),
    [groups, curves, summaries, colors, overlap, scales, domain, space, quartiles],
  );

  // Where a group sits in `groups`, for the samples, summaries, and colors kept in that order.
  const at = (group: DistributionGroup): number => indexes.get(group.id) ?? -1;
  const percentile = (datum: DistributionGroup, share: number) =>
    valueText(quantile(samples[at(datum)] ?? [], share));
  const describe = (datum: DistributionGroup) => {
    const summary = summaries[at(datum)];
    return summary
      ? `${datum.label}: median ${valueText(summary.median)}, p90 ${percentile(datum, 0.9)}, p99 ${percentile(datum, 0.99)}, ${count(summary.count)} ${noun}`
      : `${datum.label}: no ${noun}`;
  };
  const tooltip = (datum: DistributionGroup): ChartTip | null => {
    const summary = summaries[at(datum)];
    if (!summary) {
      return null;
    }
    return {
      label: datum.label,
      items: [
        {
          id: "median",
          label: "Median",
          value: valueText(summary.median),
          color: paintCss({ color: colors[at(datum)] ?? "gray" }),
        },
        {
          id: "q",
          label: "p25 to p75",
          value: `${valueText(summary.q1)} to ${valueText(summary.q3)}`,
        },
        { id: "p90", label: "p90", value: percentile(datum, 0.9) },
        { id: "p99", label: "p99", value: percentile(datum, 0.99) },
        { id: "count", label: "Count", value: count(summary.count) },
      ],
    };
  };

  const actions = (datum: DistributionGroup, chart: ChartMarkZoom): ReadonlyArray<Action> => {
    const sorted = samples[at(datum)] ?? new Float64Array();
    const from = space(quantile(sorted, 0.01));
    const to = space(quantile(sorted, 0.99));
    return [
      ...(ownActions?.(datum) ?? []),
      zoomToAction(
        () => chart.zoomTo({ x: from, w: to - from, y: at(datum), h: 1 }),
        "Zoom to p1 to p99",
      ),
      ...(showHref
        ? [
            {
              group: "open" as const,
              label: `Show these ${noun}`,
              icon: ListMagnifyingGlassIcon,
              href: showHref(datum),
            },
          ]
        : []),
      copyAction(
        "numbers",
        summaryTable([{ label: datum.label, summary: summaries[at(datum)] ?? null }]),
      ),
    ];
  };

  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: scale === "log" ? "Use a linear scale" : "Use a log scale",
      icon: RulerIcon,
      onSelect: () => setScale(scale === "log" ? "linear" : "log"),
    },
    {
      group: "other",
      label: scaling === "height" ? "Scale ridges by area" : "Scale ridges to one height",
      icon: ArrowsVerticalIcon,
      onSelect: () => setScaling(scaling === "height" ? "area" : "height"),
    },
    {
      group: "other",
      label: quartiles ? "Hide quartiles" : "Show quartiles",
      icon: quartiles ? EyeSlashIcon : EyeIcon,
      onSelect: () => setQuartiles(!quartiles),
    },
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
        groups.map((group, index) => ({ label: group.label, summary: summaries[index] ?? null })),
      ),
    ),
  ];

  const summary = useMemo(() => {
    const medians = groups.flatMap((group, index) => {
      const each = summaries[index];
      return each ? [{ group, median: each.median }] : [];
    });
    const sorted = [...medians].sort((a, b) => a.median - b.median);
    const fastest = sorted[0];
    const slowest = sorted.at(-1);
    return fastest && slowest
      ? `${groups.length} groups of ${noun}, top to bottom. Medians from ${valueText(fastest.median)} (${fastest.group.label}) to ${valueText(slowest.median)} (${slowest.group.label}).`
      : `No ${noun}.`;
  }, [groups, summaries, noun, valueText]);

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <GroupChart<DistributionGroup>
        label={label}
        summary={summary}
        groups={groups}
        colors={colors}
        orientation="horizontal"
        domain={domain}
        axis={valueAxisSpec(scale, format, ticks)}
        band={band}
        headroom={overlap - 1}
        nameAlign="baseline"
        layout={layout}
        groupOf={(id) => id}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={chartActions}
        link={(datum) => groupLink(datum)}
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        navigate={(datum, direction) => {
          const next = ridgeStep(at(datum), direction, groups.length);
          return next === null ? null : (groups[next]?.id ?? null);
        }}
      />
    </ChartCardOrBare>
  );
}

export type { DistributionGroup } from "../distribution/distribution.ts";
