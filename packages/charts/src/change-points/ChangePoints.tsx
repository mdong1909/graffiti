import { numberFormats } from "@graffiti/shared/format/format.js";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import type { Action } from "@graffiti/ui/actions";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { TimePlace } from "@graffiti/ui/timePlace";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Stack, Text, useMatches } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  ChartLineIcon,
  EyeIcon,
  EyeSlashIcon,
  GitCommitIcon,
  StairsIcon,
  TrendDownIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartButton } from "../ChartButton.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction, resetZoomAction, zoomToAction } from "../core/actions.ts";
import { AxisSync, useAxisCursor, useAxisSync } from "../core/axisSync.tsx";
import type { AxisSyncControls } from "../core/axisSync.tsx";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { crosshairMark } from "../core/crosshair.ts";
import { formatChange } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { ChartTheme } from "../core/theme.ts";
import { isZoomed } from "../core/transform.ts";
import type { ChartTransform } from "../core/transform.ts";
import type { ChartInterval } from "../scale.ts";
import {
  changePointLevels,
  detectChangePoints,
  isRegression,
  shortCommit,
} from "./changePoints.ts";
import type { ChangePointOptions, DetectedChangePoint } from "./changePoints.ts";

export type { ChangePointOptions, DetectedChangePoint } from "./changePoints.ts";

/** A commit on the axis, oldest first. */
export interface ChangePointCommit {
  /** Its full ID; the axis and flags show the first seven characters. */
  readonly id: string;
  readonly title: string;
  readonly author: { readonly name: string; readonly image?: string | undefined };
  readonly at: number;
}

/** One commit's measurement: the value the line follows and the spread of its runs. */
export interface ChangePointRun {
  readonly value: number;
  readonly low: number;
  readonly high: number;
}

/** A benchmark across the commits. */
export interface ChangePointSeries {
  readonly id: string;
  readonly label: string;
  /** One per commit, in the commits' order; null where it wasn't measured. */
  readonly runs: ReadonlyArray<ChangePointRun | null>;
  /** Whether lower is better (times, the default) or higher (throughput), so a step reads as a regression or an improvement. */
  readonly better?: "lower" | "higher" | undefined;
  /** A value in its unit: `formatElapsed` for times. */
  readonly format: (value: number) => string;
  readonly color?: ChartColor | undefined;
}

/**
 * What someone points at, selects, or opens a menu on, in the plot of `series`: a commit's column,
 * or a flag where the level changed at `commit`. Each `id` is what `selected` takes:
 * `commit:<commit id>`, the same in every plot, or `flag:<series id>:<commit id>`.
 */
export type ChangePointDatum =
  | {
      readonly kind: "commit";
      readonly id: string;
      /** The commit's place in `commits`. */
      readonly index: number;
      readonly commit: ChangePointCommit;
      readonly series: ChangePointSeries;
    }
  | {
      readonly kind: "flag";
      readonly id: string;
      readonly commit: ChangePointCommit;
      readonly series: ChangePointSeries;
      readonly point: DetectedChangePoint;
      readonly regression: boolean;
    };

const REGRESSION: ChartColor = "red";
const IMPROVEMENT: ChartColor = "blue";

/**
 * A change's arrow follows the data, up when the value rose, while its color says whether that's
 * better or worse: throughput falling is a red arrow down. The legend shows only the colors, since
 * either kind of change can go either way.
 */
function stepIcon(step: number): Icon {
  return step > 0 ? TrendUpIcon : TrendDownIcon;
}
const FLAG = 8;
/** Pixels a flag's words need before the next flag. */
const FLAG_WORDS = 120;

/** Room under the last plot for the commits' labels, inside its height. */
const COMMIT_LABELS = 20;

export type ChangePointsProps = ChartCardOrLabel & {
  commits: ReadonlyArray<ChangePointCommit>;
  /** Each benchmark gets a plot of its own on the shared commit axis. */
  series: ReadonlyArray<ChangePointSeries>;
  /** How change points are found; see `detectChangePoints`. */
  detection?: ChangePointOptions | undefined;
  /** Where a commit opens, for its menu and its flags. */
  commitHref?: ((commit: ChangePointCommit) => string) | undefined;
  /**
   * Each plot's whole height in pixels, the commits' labels under the last one included (120 by
   * default).
   */
  plotHeight?: number | undefined;
  /** A commit's or a change's own items, before the chart's. */
  actions?: ((datum: ChangePointDatum) => ReadonlyArray<Action>) | undefined;
  /** The selected mark's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: ChangePointDatum | null) => void) | undefined;
};

/**
 * Benchmarks across commits, a plot each on one commit axis: a line through each commit's value
 * over the spread of its runs, the level it held between changes, and a flag where a regression
 * or an improvement starts, naming the commit and the size of the step. Change points come from
 * `detectChangePoints`. Pointing at a commit shows it in every plot, and zoom is shared.
 */
export function ChangePoints(props: ChangePointsProps): ReactElement {
  const count = props.commits.length;
  const domain: ChartInterval = useMemo(() => [-0.5, count - 0.5], [count]);
  // The plots share one view and one cursor along the commits.
  return (
    <AxisSync full={domain}>
      <ChangePointsBody {...props} domain={domain} />
    </AxisSync>
  );
}

function ChangePointsBody({
  commits,
  series,
  detection,
  commitHref,
  plotHeight = 120,
  domain,
  actions,
  selected,
  initialSelected,
  onSelect,
  ...props
}: ChangePointsProps & { domain: ChartInterval }): ReactElement {
  const named = resolveChartCard(props, { icon: ChartLineIcon, color: "grape" });
  // One selection for every plot, so a commit picked in one is picked in all of them.
  const [ownSelected, setOwnSelected] = useState<string | null>(initialSelected ?? null);
  const picked = selected !== undefined ? selected : ownSelected;
  const select = (datum: ChangePointDatum | null) => {
    setOwnSelected(datum?.id ?? null);
    onSelect?.(datum);
  };
  const { region } = useTimeClock();
  const percent = (step: number) => formatChange(step, region);
  const gutter = useMatches({ base: 52, sm: 72 });
  // New commits widen the axis, and the view follows it until it's zoomed.
  const sync = useAxisSync();
  const [spread, setSpread] = useState(true);
  const [levels, setLevels] = useState(true);
  const zoomed = isZoomed(sync.view, domain);

  const found = useMemo(
    () =>
      series.map((each) => {
        const values = each.runs.map((run) => run?.value ?? null);
        const points = detectChangePoints(values, detection);
        return {
          series: each,
          points,
          levels: changePointLevels(values, points),
        };
      }),
    [series, detection],
  );

  const zoomAround = (index: number, reach = Math.max(6, (detection?.window ?? 8) * 2)) =>
    sync.setView([Math.max(domain[0], index - reach), Math.min(domain[1], index + reach)]);

  const options = (): Array<Action> => [
    {
      group: "other",
      label: spread ? "Hide the spread" : "Show the spread",
      icon: spread ? EyeSlashIcon : EyeIcon,
      onSelect: () => setSpread(!spread),
    },
    {
      group: "other",
      label: levels ? "Hide the levels" : "Show the levels",
      icon: StairsIcon,
      onSelect: () => setLevels(!levels),
    },
  ];

  return (
    <ChartCardOrBare
      card={named.card}
      actions={() => [
        ...options(),
        ...(zoomed ? [resetZoomAction(() => sync.setView(domain))] : []),
      ]}
    >
      {/* The plots are named by their benchmarks, inside one group named for the whole chart. */}
      <Stack gap="var(--graffiti-section-heading-gap)" role="group" aria-label={named.label}>
        <CommitLine commits={commits} href={commitHref} />
        {found.map((each, index) => (
          <ChangePointPlot
            key={each.series.id}
            series={each.series}
            points={each.points}
            levels={levels ? each.levels : []}
            spread={spread}
            commits={commits}
            domain={domain}
            cursor={sync.cursor}
            axis={index === found.length - 1}
            gutter={gutter}
            height={plotHeight}
            percent={percent}
            commitHref={commitHref}
            zoomAround={zoomAround}
            options={options}
            datumActions={actions}
            selected={picked}
            onSelect={select}
          />
        ))}
        <Box pl={gutter}>
          <ChartLegend
            align="start"
            items={[
              {
                id: "regression",
                label: "Regression",
                mark: { kind: "point", color: REGRESSION, style: "dot" },
              },
              {
                id: "improvement",
                label: "Improvement",
                mark: { kind: "point", color: IMPROVEMENT, style: "dot" },
              },
            ]}
          />
        </Box>
      </Stack>
    </ChartCardOrBare>
  );
}

/**
 * The commit under the pointer or keys, or the latest: who made it, its ID, its title, and when.
 * It follows the cursor by itself, so pointing renders no plot.
 */
function CommitLine({
  commits,
  href,
}: {
  commits: ReadonlyArray<ChangePointCommit>;
  href: ChangePointsProps["commitHref"];
}): ReactElement | null {
  const cursor = useAxisCursor();
  const latest = cursor === null;
  const commit = commits[latest ? commits.length - 1 : commitNear(cursor, commits.length)];
  if (!commit) {
    return null;
  }
  return (
    <Group gap={8} wrap="nowrap" style={{ minWidth: 0, minHeight: 22 }}>
      <GitCommitIcon size={14} style={{ flex: "none", color: "var(--graffiti-chart-axis)" }} />
      <AccountAvatar name={commit.author.name} src={commit.author.image} size={18} />
      <Text
        ff="monospace"
        fz="xs"
        fw={600}
        style={{ flex: "none" }}
        component={href ? "a" : "span"}
        href={href?.(commit)}
        c="inherit"
      >
        {shortCommit(commit.id)}
      </Text>
      <Text fz="xs" truncate style={{ minWidth: 0 }}>
        {commit.title}
      </Text>
      <Text fz="xs" c="dimmed" style={{ flex: "none" }}>
        <TimePlace value="column">
          <RelativeTime at={commit.at} verb={latest ? "Latest commit" : "Committed"} />
        </TimePlace>
      </Text>
    </Group>
  );
}

/** One benchmark's plot on the shared commit axis, with its name and its changes over it. */
function ChangePointPlot({
  series,
  points,
  levels,
  spread,
  commits,
  domain,
  cursor,
  axis,
  gutter,
  height,
  percent,
  commitHref,
  zoomAround,
  options,
  datumActions,
  selected,
  onSelect,
}: {
  series: ChangePointSeries;
  points: ReadonlyArray<DetectedChangePoint>;
  levels: ReadonlyArray<{ from: number; to: number; mean: number }>;
  spread: boolean;
  commits: ReadonlyArray<ChangePointCommit>;
  domain: ChartInterval;
  cursor: AxisSyncControls["cursor"];
  axis: boolean;
  gutter: number;
  height: number;
  percent: (step: number) => string;
  commitHref: ChangePointsProps["commitHref"];
  zoomAround: (index: number) => void;
  options: () => Array<Action>;
  datumActions: ChangePointsProps["actions"];
  selected: string | null;
  onSelect: (datum: ChangePointDatum | null) => void;
}): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  const line: ChartColor = series.color ?? "grape";
  const better = series.better ?? "lower";
  const labels = axis ? COMMIT_LABELS : 0;
  const commitId = (index: number) => `commit:${commits[index]?.id ?? index}`;
  const flagId = (index: number) => `flag:${series.id}:${commits[index]?.id ?? index}`;
  // Which commit each mark is on, for the keys to show it in every plot.
  const indexOf = useMemo(
    () =>
      new Map(
        commits.flatMap((commit, index) => [
          [`commit:${commit.id}`, index],
          [`flag:${series.id}:${commit.id}`, index],
        ]),
      ),
    [commits, series.id],
  );
  // The values' extent, with room over the top for the flags, and the flags' height.
  const { values, flagAt } = useMemo(() => {
    let low = Infinity;
    let high = -Infinity;
    for (const run of series.runs) {
      if (run) {
        low = Math.min(low, run.low, run.value);
        high = Math.max(high, run.high, run.value);
      }
    }
    if (!Number.isFinite(low)) {
      return { values: [0, 1] as ChartInterval, flagAt: 0.9 };
    }
    const pad = (high - low || Math.abs(high) || 1) * 0.12;
    return { values: [low - pad, high + pad * 3.8] as ChartInterval, flagAt: high + pad * 2.2 };
  }, [series.runs]);

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<ChangePointDatum>> => {
      const marks: Array<ChartMark<ChangePointDatum>> = [];
      // A line and its spread break where a commit wasn't measured.
      const stretches: Array<Array<{ index: number; run: ChangePointRun }>> = [];
      let current: Array<{ index: number; run: ChangePointRun }> = [];
      series.runs.forEach((run, index) => {
        if (run) {
          current.push({ index, run });
        } else if (current.length > 0) {
          stretches.push(current);
          current = [];
        }
      });
      if (current.length > 0) {
        stretches.push(current);
      }
      for (const stretch of stretches) {
        if (spread) {
          marks.push({
            kind: "path",
            points: stretch.map(({ index, run }) => [index, run.high] as const),
            close: { along: stretch.map(({ index, run }) => [index, run.low] as const) },
            fill: { color: line, part: "fill" },
            opacity: 0.7,
            layer: "back",
          });
        }
        marks.push({
          kind: "path",
          points: stretch.map(({ index, run }) => [index, run.value] as const),
          stroke: { color: line },
          lineWidth: 1.5,
        });
      }
      for (const level of levels) {
        marks.push({
          kind: "path",
          points: [
            [level.from - 0.5, level.mean],
            [level.to - 0.5, level.mean],
          ],
          stroke: "cursor-line",
          lineWidth: 1,
          dash: [4, 3],
          opacity: 0.6,
          layer: "front",
        });
      }
      marks.push(
        crosshairMark<ChangePointDatum>({
          steps: commits.map((commit, index) => ({
            at: index,
            id: commitId(index),
            datum: { kind: "commit", id: commitId(index), index, commit, series },
          })),
          y: values,
        }),
      );
      const pixelsPerCommit = frame.width / Math.max(1, frame.view.x[1] - frame.view.x[0]);
      points.forEach((point, at) => {
        const regression = isRegression(point.step, better);
        const paint = { color: regression ? REGRESSION : IMPROVEMENT } as const;
        const x = point.index - 0.5;
        const next = points[at + 1];
        const commit = commits[point.index];
        // Up to the next flag, or the plot's right edge, so a label is never cut off.
        const room = ((next ? next.index - 0.5 : frame.view.x[1]) - x) * pixelsPerCommit;
        marks.push(
          {
            kind: "rule",
            axis: "x",
            at: x,
            stroke: paint,
            lineWidth: 1.5,
            dash: [3, 3],
            layer: "back",
          },
          {
            kind: "point",
            id: flagId(point.index),
            datum: commit && {
              kind: "flag",
              id: flagId(point.index),
              commit,
              series,
              point,
              regression,
            },
            x,
            y: flagAt,
            r: FLAG,
            fill: paint,
            icon: stepIcon(point.step),
            iconPaint: "panel",
            layer: "front",
          },
        );
        if (room > FLAG_WORDS) {
          marks.push({
            kind: "text",
            x,
            y: flagAt,
            dx: FLAG + 4,
            text: `${percent(point.step)} at ${shortCommit(commits[point.index]?.id ?? "")}`,
            fill: paint,
            weight: 600,
            layer: "front",
          });
        }
      });
      return marks;
    },
    // `percent` writes the reader's digits, which don't change while the chart is up.
    [series, spread, levels, commits, points, values, flagAt, better, line],
  );

  const commitAt = (index: number) => commits[index];
  const runText = (run: ChangePointRun | null | undefined) =>
    run
      ? `${series.format(run.value)}, runs from ${series.format(run.low)} to ${series.format(run.high)}`
      : "not measured";
  const describe = (datum: ChangePointDatum): string => {
    if (datum.kind === "commit") {
      const commit = commitAt(datum.index);
      return `${shortCommit(commit?.id ?? "")}, ${commit?.title ?? ""}: ${runText(series.runs[datum.index])}`;
    }
    const commit = commitAt(datum.point.index);
    return `${datum.regression ? "Regression" : "Improvement"} of ${percent(datum.point.step)} at ${shortCommit(commit?.id ?? "")}, ${commit?.title ?? ""}: from ${series.format(datum.point.before)} to ${series.format(datum.point.after)}`;
  };
  const tooltip = (datum: ChangePointDatum): ChartTip => {
    if (datum.kind === "commit") {
      const commit = commitAt(datum.index);
      const run = series.runs[datum.index];
      return {
        label: shortCommit(commit?.id ?? ""),
        items: [
          {
            id: "value",
            label: series.label,
            value: run ? series.format(run.value) : "Not measured",
            color: paintCss({ color: line }),
            note: run ? `${series.format(run.low)} to ${series.format(run.high)}` : undefined,
          },
          { id: "commit", label: commit?.title ?? "", note: commit?.author.name },
        ],
      };
    }
    const commit = commitAt(datum.point.index);
    return {
      label: `${datum.regression ? "Regression" : "Improvement"} at ${shortCommit(commit?.id ?? "")}`,
      items: [
        {
          id: "step",
          label: "Step",
          value: percent(datum.point.step),
          color: paintCss({ color: datum.regression ? REGRESSION : IMPROVEMENT }),
        },
        { id: "before", label: "Before", value: series.format(datum.point.before) },
        { id: "after", label: "After", value: series.format(datum.point.after) },
        { id: "commit", label: commit?.title ?? "", note: commit?.author.name },
      ],
    };
  };
  const actions = (datum: ChangePointDatum): Array<Action> => {
    const index = datum.kind === "commit" ? datum.index : datum.point.index;
    const commit = commitAt(index);
    if (!commit) {
      return [];
    }
    return [
      ...(datumActions?.(datum) ?? []),
      zoomToAction(
        () => zoomAround(index),
        datum.kind === "flag" ? "Zoom to this change" : "Zoom in here",
      ),
      ...(commitHref
        ? [
            {
              group: "open" as const,
              label: "Open the commit",
              icon: ArrowSquareOutIcon,
              href: commitHref(commit),
            },
          ]
        : []),
      copyAction("commit ID", commit.id),
      ...(datum.kind === "flag"
        ? [
            copyAction(
              "change",
              `${series.label} ${percent(datum.point.step)} at ${shortCommit(commit.id)}`,
            ),
          ]
        : []),
    ];
  };

  // The chart draws the cursor's line; this marks the value of the commit it's on.
  const overlay = (
    ctx: CanvasRenderingContext2D,
    t: ChartTransform,
    theme: ChartTheme,
    at: number | null,
  ) => {
    const index = at === null ? null : commitNear(at, commits.length);
    const run = index === null ? null : series.runs[index];
    if (index !== null && run) {
      ctx.beginPath();
      ctx.arc(t.x(index), t.y(run.value), 3.5, 0, Math.PI * 2);
      ctx.fillStyle = theme.paint({ color: line });
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = theme.paint("panel");
      ctx.stroke();
    }
  };

  const measured = series.runs.filter((run): run is ChangePointRun => run !== null);
  const last = measured.at(-1);
  const summary = `${series.label} across ${numbers.count(commits.length, "commit")}${last ? `, ${series.format(last.value)} at the latest` : ""}. ${
    points.length === 0
      ? "No changes found."
      : `${numbers.count(points.length, "change")}: ${points
          .map(
            (point) =>
              `${percent(point.step)} at ${shortCommit(commitAt(point.index)?.id ?? "")}, ${isRegression(point.step, better) ? "a regression" : "an improvement"}`,
          )
          .join("; ")}.`
  }`;

  return (
    <Stack gap={4}>
      <Group gap={8} wrap="wrap" justify="space-between" pl={gutter}>
        <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
          <span
            aria-hidden
            style={{
              width: 8,
              height: 8,
              flex: "none",
              borderRadius: "var(--mantine-radius-xl)",
              cornerShape: "round",
              background: paintCss({ color: line }),
            }}
          />
          <Text ff="monospace" fz="xs" fw={600} truncate>
            {series.label}
          </Text>
          {last ? (
            <Text fz="xs" c="dimmed" style={{ flex: "none" }}>
              {series.format(last.value)}
            </Text>
          ) : null}
        </Group>
        <Group gap={6} wrap="wrap">
          {points.map((point) => {
            const regression = isRegression(point.step, better);
            const FlagIcon = stepIcon(point.step);
            const commit = commitAt(point.index);
            return (
              <ChartButton
                key={point.index}
                onClick={() => zoomAround(point.index)}
                // Pointing or tabbing to a chip shows its commit in every plot.
                onPointerEnter={() => cursor.set(point.index)}
                onPointerLeave={() => cursor.set(null)}
                onFocus={() => cursor.set(point.index)}
                onBlur={() => cursor.set(null)}
                aria-label={`Zoom to the ${regression ? "regression" : "improvement"} of ${percent(point.step)} at ${shortCommit(commit?.id ?? "")}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "1px 6px",
                  borderRadius: "var(--mantine-radius-sm)",
                  cornerShape: "squircle",
                  background: paintCss({
                    color: regression ? REGRESSION : IMPROVEMENT,
                    part: "fill",
                  }),
                  color: paintCss({ color: regression ? REGRESSION : IMPROVEMENT, part: "ink" }),
                  fontSize: "var(--graffiti-chart-font-size)",
                  userSelect: "none",
                }}
              >
                <FlagIcon size={12} weight="bold" />
                <span style={{ fontWeight: 600 }}>{percent(point.step)}</span>
                <span style={{ fontFamily: "var(--mantine-font-family-monospace)" }}>
                  {shortCommit(commit?.id ?? "")}
                </span>
              </ChartButton>
            );
          })}
        </Group>
      </Group>
      <Chart<ChangePointDatum>
        label={series.label}
        summary={summary}
        height={height + labels}
        x={{
          domain,
          spec: {
            type: "linear",
            format: (index) =>
              Number.isInteger(index) ? shortCommit(commitAt(index)?.id ?? "") : "",
          },
          zoom: true,
          labels,
          grid: true,
          maxZoom: Math.max(1, commits.length / 8),
        }}
        y={{
          domain: values,
          spec: { type: "linear", format: series.format },
          labels: gutter,
          grid: true,
        }}
        drag="pan"
        layout={layout}
        detail={(next) => Math.round(Math.log2(next.x[1] - next.x[0]) * 2)}
        describe={describe}
        tooltip={tooltip}
        actions={actions}
        chartActions={options}
        selected={selected}
        onSelect={onSelect}
        onFocusMark={(id) => {
          // The keys show the commit they're on in every plot, as pointing does.
          const index = indexOf.get(id);
          if (index !== undefined) {
            cursor.set(index);
          }
        }}
        onActivate={(datum) =>
          zoomAround(datum.kind === "commit" ? datum.index : datum.point.index)
        }
        // Left and right step through the commits on their own; up and down reach a change's flag.
        navigate={(datum, direction) => {
          if (datum.kind === "flag") {
            return direction === "down" ? commitId(datum.point.index) : null;
          }
          return direction === "up" && points.some((point) => point.index === datum.index)
            ? flagId(datum.index)
            : null;
        }}
        overlay={overlay}
        style={{ cursor: "crosshair" }}
      />
    </Stack>
  );
}

/** The commit nearest a place on the axis. */
function commitNear(at: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(at)));
}
