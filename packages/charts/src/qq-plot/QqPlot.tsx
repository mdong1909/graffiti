import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import {
  ChartScatterIcon,
  EqualsIcon,
  EyeIcon,
  GitDiffIcon,
  RulerIcon,
  ScalesIcon,
  TrendDownIcon,
  TrendUpIcon,
  WaveSineIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartAxisTitle } from "../ChartAxisTitle.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartTip } from "../core/Chart.tsx";
import { formatCount, formatElapsed } from "../core/format.ts";
import { useChartLink } from "../core/link.tsx";
import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import {
  groupColor,
  groupLink,
  linksToGroup,
  valueAxisSpec,
} from "../distribution/distribution.ts";
import type { DistributionGroup, DistributionScale } from "../distribution/distribution.ts";
import { distributionSpace } from "../distribution/distributionScale.ts";
import {
  normalQuantile,
  normalShare,
  percentileName,
  qqDeviations,
  qqPoints,
  robustNormalFit,
  sortedSample,
} from "../distribution/stats.ts";
import type { NormalFit, QqPoint, QqReference } from "../distribution/stats.ts";
import {
  fitLine,
  nearestShare,
  QQ_OFF_LINE,
  QQ_PERCENTILE_TICKS,
  qqDeparture,
  qqDomain,
  qqPercentile,
  qqPointId,
  qqSpace,
  zDomain,
} from "./qqPlot.ts";
import type { QqComparison, QqDatum, QqDeparture } from "./qqPlot.ts";

/** The two samples a QQ plot compares when each group is plotted against its `before` sample. */
export interface QqPlotCompare {
  /** What each group's `before` sample is: "4.13". */
  readonly before: string;
  /** What its `values` are: "4.14". */
  readonly after: string;
}

export type QqPlotProps = ChartCardOrLabel & {
  /** One set of points each: routes, releases. */
  groups: ReadonlyArray<DistributionGroup>;
  /** Names each group's `before` sample and its `values`, so the menu can plot one against the other. */
  compare?: QqPlotCompare | undefined;
  /** What the groups are compared with first; a log-normal fit by default. The menu switches it. */
  initialComparison?: QqComparison | undefined;
  /** What one value is: "requests". */
  noun?: string | undefined;
  /** How a value reads; durations in milliseconds by default. */
  format?: ((value: number) => string) | undefined;
  /** Values the log scale marks, for units that don't step by ten. */
  ticks?: ReadonlyArray<number> | undefined;
  height?: number | undefined;
  /** The selected point's id (`QqDatum["id"]`), when you keep it. */
  selected?: string | null | undefined;
  /** The point selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: QqDatum | null) => void) | undefined;
  /** Menu items for a point, beside the chart's own. */
  actions?: ((datum: QqDatum) => ReadonlyArray<Action>) | undefined;
};

/** One group's points against the comparison, how far each is off the line, and where its tail leaves it. */
interface QqSeries {
  readonly points: ReadonlyArray<QqPoint>;
  /** The fit the points are read against; none against a `before` sample. */
  readonly fit: NormalFit | null;
  readonly deviations: ReadonlyArray<number>;
  readonly departure: QqDeparture | null;
}

const LEFT = 52;
const BOTTOM = 22;
const NO_GROUP: DistributionGroup = { id: "", label: "", values: [] };
const NO_SERIES: QqSeries = { points: [], fit: null, deviations: [], departure: null };
const Z_TICKS = QQ_PERCENTILE_TICKS.map(normalQuantile);
const zTick = (z: number) => percentileName(normalShare(z));

/** How a point's value compares with what was expected there: "52% slower", "about the same". */
function differenceText(point: QqPoint): string | null {
  if (point.expected <= 0 || point.observed <= 0) {
    return null;
  }
  const change = Math.round((point.observed / point.expected - 1) * 100);
  if (change === 0) {
    return "about the same";
  }
  return change > 0 ? `${change}% slower` : `${-change}% faster`;
}

/**
 * Each group's quantiles against a normal or log-normal fit, or against its own `before` sample,
 * with the line y = x where they'd agree. Points on the line are rings; points off it are dots,
 * so where a tail leaves the line (a slow mode, a regression from p90 up) stands out, and the
 * summary under the plot names that percentile for each group. Hovering a point says which
 * percentile it is, what it was, and what was expected.
 */
export function QqPlot({
  groups,
  compare,
  initialComparison = "lognormal",
  noun = "requests",
  format,
  ticks,
  height = 280,
  selected,
  initialSelected,
  onSelect,
  actions: ownActions,
  ...named
}: QqPlotProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: ChartScatterIcon, color: "grape" });
  const { region } = useTimeClock();
  const valueText = format ?? formatElapsed;
  const count = (value: number) => formatCount(value, region);
  const comparable = compare !== undefined && groups.some((group) => group.before !== undefined);
  const [chosen, setComparison] = useState<QqComparison>(initialComparison);
  const comparison: QqComparison = chosen === "before" && !comparable ? "lognormal" : chosen;
  const [scale, setScale] = useState<DistributionScale>("log");
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const link = useChartLink();
  const space = useMemo(() => distributionSpace(scale), [scale]);
  const colors = useMemo(
    (): ReadonlyArray<ChartColor> => groups.map((group, index) => groupColor(group, index)),
    [groups],
  );
  const shown = useMemo(
    () => groups.flatMap((group, index) => (hidden.has(group.id) ? [] : [index])),
    [groups, hidden],
  );

  const series = useMemo((): ReadonlyArray<QqSeries> => {
    const positive = scale === "log" || comparison === "lognormal";
    const distance = qqSpace(comparison, scale);
    return groups.map((group) => {
      const sorted = sortedSample(group.values, positive);
      if (comparison === "before" && !group.before) {
        return NO_SERIES;
      }
      const reference: QqReference =
        comparison === "before"
          ? { kind: "sample", sorted: sortedSample(group.before ?? [], positive) }
          : { kind: comparison };
      const points = qqPoints(sorted, reference);
      const deviations = qqDeviations(points, sorted, distance);
      return {
        points,
        fit: comparison === "before" ? null : robustNormalFit(sorted, comparison === "lognormal"),
        deviations,
        departure: qqDeparture(points, deviations),
      };
    });
  }, [groups, comparison, scale]);

  // Against a fit, x is each point's normal quantile, read as its percentile, and y its value;
  // against a `before` sample, both axes are values on one extent, so agreeing points sit on y = x.
  const fitted = comparison !== "before";
  const shownPoints = useMemo(
    () => shown.flatMap((index) => (series[index] ?? NO_SERIES).points),
    [shown, series],
  );
  const yDomain = useMemo(
    () =>
      qqDomain(
        shownPoints.flatMap((point) =>
          fitted ? [point.observed] : [point.observed, point.expected],
        ),
        scale,
      ),
    [shownPoints, fitted, scale],
  );
  const xDomain = useMemo(
    () => (fitted ? zDomain(shownPoints.map((point) => point.share)) : yDomain),
    [fitted, shownPoints, yDomain],
  );
  const valueAxis = valueAxisSpec(scale, format, ticks);

  const at = (index: number) => groups[index] ?? NO_GROUP;
  const indexes = useMemo(() => new Map(groups.map((group, index) => [group.id, index])), [groups]);
  // Where a datum's group sits in `groups`, for the series and colors kept in that order.
  const slot = (datum: QqDatum): number => indexes.get(datum.group.id) ?? -1;
  // A point a log scale can place: its value, and against a sample, the sample's value too.
  const placeable = (point: QqPoint) =>
    scale === "linear" || (point.observed > 0 && (fitted || point.expected > 0));

  // What the axes and the words call the two sides of each point.
  const reference =
    comparison === "normal"
      ? "a normal fit"
      : comparison === "lognormal"
        ? "a log-normal fit"
        : (compare?.before ?? "");
  const expectedName =
    comparison === "normal"
      ? "If normal"
      : comparison === "lognormal"
        ? "If log-normal"
        : (compare?.before ?? "");
  const observedName = comparison === "before" ? (compare?.after ?? "") : "Observed";
  const xTitle = fitted ? "percentile, spaced as a normal curve" : (compare?.before ?? "");
  const yTitle = fitted ? "observed" : (compare?.after ?? "");

  const layout = useCallback((): ReadonlyArray<ChartMark<QqDatum>> => {
    const marks: Array<ChartMark<QqDatum>> = [];
    if (!fitted) {
      marks.push({
        kind: "path",
        points: [
          [yDomain[0], yDomain[0]],
          [yDomain[1], yDomain[1]],
        ],
        stroke: "axis",
        lineWidth: 1,
        dash: [4, 4],
        layer: "back",
      });
    }
    for (const index of shown) {
      const group = groups[index];
      if (!group) {
        continue;
      }
      const { points, fit, deviations } = series[index] ?? NO_SERIES;
      const paint = { color: colors[index] ?? "gray" };
      if (fit) {
        // Each group's own fit, as the line its points would sit on.
        marks.push({
          kind: "path",
          points: fitLine(fit, comparison === "lognormal", xDomain)
            .filter(([, value]) => scale === "linear" || value > 0)
            .map(([z, value]) => [z, space(value)] as const),
          stroke: paint,
          lineWidth: 1,
          dash: [4, 4],
          layer: "back",
        });
      }
      points.forEach((point, place) => {
        if (!placeable(point)) {
          return;
        }
        const off = Math.abs(deviations[place] ?? 0) > QQ_OFF_LINE;
        const id = qqPointId(group.id, place);
        marks.push({
          kind: "point",
          id,
          datum: { id, group, index: place, point },
          x: fit ? normalQuantile(point.share) : space(point.expected),
          y: space(point.observed),
          r: off ? 3.5 : 2.5,
          shape: off ? "dot" : "ring",
          fill: paint,
          lineWidth: 1.25,
        });
      });
    }
    return marks;
    // `placeable` reads only `scale` and `fitted`.
  }, [fitted, yDomain, xDomain, shown, series, groups, colors, comparison, scale, space]);

  const describe = (datum: QqDatum): string => {
    const { point } = datum;
    const name = `${datum.group.label} ${qqPercentile(point.share)}`;
    return comparison === "before"
      ? `${name}: ${valueText(point.observed)} in ${observedName}, ${valueText(point.expected)} in ${expectedName}`
      : `${name}: ${valueText(point.observed)}, ${valueText(point.expected)} ${expectedName.toLowerCase()}`;
  };

  const tooltip = (datum: QqDatum): ChartTip | null => {
    const { point } = datum;
    const difference = differenceText(point);
    const items: Array<ChartTooltipItem> = [
      {
        id: "observed",
        label: observedName,
        value: valueText(point.observed),
        color: paintCss({ color: colors[slot(datum)] ?? "gray" }),
      },
      { id: "expected", label: expectedName, value: valueText(point.expected) },
    ];
    if (difference) {
      items.push({ id: "difference", label: "Difference", value: difference });
    }
    return { label: `${datum.group.label}, ${qqPercentile(point.share)}`, items };
  };

  const pointsTable = () =>
    [
      ["", "percentile", observedName.toLowerCase(), expectedName.toLowerCase()].join("\t"),
      ...shown.flatMap((index) =>
        (series[index] ?? NO_SERIES).points.map((point) =>
          [
            at(index).label,
            qqPercentile(point.share),
            valueText(point.observed),
            valueText(point.expected),
          ].join("\t"),
        ),
      ),
    ].join("\n");

  const chartActions = (): Array<Action> => [
    {
      group: "other",
      label: "Compare with",
      icon: ScalesIcon,
      choices: [
        {
          label: "A normal fit",
          icon: WaveSineIcon,
          current: comparison === "normal",
          onSelect: () => setComparison("normal"),
        },
        {
          label: "A log-normal fit",
          icon: WaveSineIcon,
          current: comparison === "lognormal",
          onSelect: () => setComparison("lognormal"),
        },
        ...(comparable
          ? [
              {
                label: compare.before,
                icon: GitDiffIcon,
                current: comparison === "before",
                onSelect: () => setComparison("before"),
              },
            ]
          : []),
      ],
    },
    {
      group: "other",
      label: scale === "log" ? "Use a linear scale" : "Use a log scale",
      icon: RulerIcon,
      onSelect: () => setScale(scale === "log" ? "linear" : "log"),
    },
    copyAction("as a table", pointsTable()),
  ];

  const actions = (datum: QqDatum): Array<Action> => {
    const { point, group } = datum;
    const alone = shown.length === 1 && shown[0] === slot(datum);
    return [
      ...(ownActions?.(datum) ?? []),
      ...(groups.length > 1
        ? [
            {
              group: "primary" as const,
              label: alone ? "Show every group" : `Show only ${group.label}`,
              icon: EyeIcon,
              onSelect: () =>
                setHidden(
                  alone
                    ? new Set()
                    : new Set(groups.flatMap((each) => (each.id === group.id ? [] : [each.id]))),
                ),
            },
          ]
        : []),
      copyAction(`${qqPercentile(point.share)} value`, valueText(point.observed)),
    ];
  };

  const verdict = (index: number): string => {
    const { departure, points } = series[index] ?? NO_SERIES;
    if (points.length === 0) {
      return `no ${noun} to compare`;
    }
    if (!departure) {
      return `follows ${reference} to the slowest`;
    }
    return departure.share <= 0.05
      ? `${departure.direction} than ${reference} throughout`
      : `${departure.direction} than ${reference} from ${qqPercentile(departure.share)} up`;
  };

  const summary = useMemo(() => {
    const words = groups.map((group, index) => `${group.label} ${verdict(index)}`);
    return `${count(groups.length)} groups of ${noun} against ${reference}. ${words.join(". ")}.`;
    // `verdict` and `count` read only what's listed.
  }, [groups, series, noun, reference, region]);

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <ChartAxisTitle axis="y">{yTitle}</ChartAxisTitle>
      <Chart<QqDatum>
        label={label}
        summary={summary}
        height={height}
        x={{
          domain: xDomain,
          spec: fitted ? { type: "linear", ticks: Z_TICKS, format: zTick } : valueAxis,
          labels: BOTTOM,
          grid: true,
        }}
        y={{ domain: yDomain, spec: valueAxis, labels: LEFT, grid: true }}
        layout={layout}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={chartActions}
        related={(datum) =>
          (series[slot(datum)] ?? NO_SERIES).points.map((_, index) =>
            qqPointId(datum.group.id, index),
          )
        }
        link={(datum) => groupLink(datum.group)}
        selected={selected}
        initialSelected={initialSelected}
        onSelect={onSelect}
        navigate={(datum, direction) => {
          const points = (series[slot(datum)] ?? NO_SERIES).points;
          if (direction === "left" || direction === "right") {
            const step = direction === "left" ? -1 : 1;
            let next = datum.index + step;
            for (let point = points[next]; point && !placeable(point); point = points[next]) {
              next += step;
            }
            return points[next] ? qqPointId(datum.group.id, next) : null;
          }
          const group = shown[shown.indexOf(slot(datum)) + (direction === "up" ? -1 : 1)];
          const point = points[datum.index];
          if (group === undefined || !point) {
            return null;
          }
          const shares = (series[group] ?? NO_SERIES).points.map((each) => each.share);
          return qqPointId(at(group).id, nearestShare(shares, point.share));
        }}
      />
      <ChartAxisTitle axis="x">{xTitle}</ChartAxisTitle>
      {/* Each group's verdict, which doubles as its legend: click to hide it, Alt-click to show only it. */}
      <ChartLegend
        align="start"
        items={groups.map((group, index) => {
          const departure = (series[index] ?? NO_SERIES).departure;
          return {
            id: group.id,
            label: group.label,
            mark: { kind: "point", color: colors[index] ?? "gray", style: "dot" },
            note: {
              text: verdict(index),
              icon: !departure
                ? EqualsIcon
                : departure.direction === "slower"
                  ? TrendUpIcon
                  : TrendDownIcon,
              paint: !departure ? "axis" : departure.direction === "slower" ? "slow" : "ok",
            },
          };
        })}
        hidden={hidden}
        onToggle={setHidden}
        onLight={(id) => {
          const group = groups.find((each) => each.id === id);
          link.hover(group ? groupLink(group) : null);
        }}
        lit={(id) => linksToGroup(link.hovered, id) || linksToGroup(link.selected, id)}
      />
    </ChartCardOrBare>
  );
}
