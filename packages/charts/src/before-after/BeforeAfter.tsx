import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Card, Group, Stack, Text } from "@mantine/core";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CopyIcon,
  EqualsIcon,
  EyeIcon,
  EyeSlashIcon,
  GaugeIcon,
  HourglassHighIcon,
  ListIcon,
  RabbitIcon,
  RowsIcon,
  SortAscendingIcon,
  SortDescendingIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction } from "../core/actions.ts";
import { axisTicks } from "../core/axes.ts";
import type { ChartAxisSpec } from "../core/axes.ts";
import { useElementWidth } from "../core/canvas.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame } from "../core/Chart.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowStackedName, ChartRowsLayout } from "../core/ChartRows.tsx";
import { formatChange, formatElapsed } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartColor, ChartPaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { valueExtent } from "../scale.ts";
import {
  beforeAfterRows,
  CHANGE_TICKS,
  changeDomain,
  compareBenchmark,
  verdictCounts,
} from "./beforeAfter.ts";
import type {
  BeforeAfterBenchmark,
  BeforeAfterRow,
  BeforeAfterSort,
  BenchmarkVerdict,
  ComparedBenchmark,
} from "./beforeAfter.ts";

export type { BeforeAfterBenchmark, BenchmarkComparison, BenchmarkVerdict } from "./beforeAfter.ts";

/** How each verdict looks: its name, color, icon, and badge. */
const VERDICTS: Record<
  BenchmarkVerdict,
  { label: string; color: ChartColor; icon: Icon; tone: BadgeTone }
> = {
  slower: { label: "Slower", color: "red", icon: HourglassHighIcon, tone: "danger" },
  faster: { label: "Faster", color: "blue", icon: RabbitIcon, tone: "info" },
  same: { label: "No change", color: "gray", icon: EqualsIcon, tone: "neutral" },
};
const VERDICT_ORDER: ReadonlyArray<BenchmarkVerdict> = ["slower", "faster", "same"];

const ROW = 22;
const NAMES = 280;
const DOT = 4.5;
const BAR = 4;
/** Pixels between the axis' labels. */
const TICK_GAP = 52;

export type BeforeAfterProps<B extends BeforeAfterBenchmark> = ChartCardOrLabel & {
  benchmarks: ReadonlyArray<B>;
  /** What the two runs are, in words: `{ before: "main", after: "this branch" }`. */
  runs: { readonly before: string; readonly after: string };
  /**
   * How a sample reads; times in milliseconds by default. A benchmark in a unit of its own
   * (operations a second) carries its own `format`, which wins.
   */
  format?: ((value: number) => string) | undefined;
  /** A benchmark's own actions for its menu: open its history, its source. */
  actions?: ((benchmark: B) => ReadonlyArray<Action>) | undefined;
  /** The selected benchmark's id, whose samples show under the rows, when you keep it. */
  selected?: string | null | undefined;
  /** The benchmark selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((benchmark: B | null) => void) | undefined;
  /**
   * The tallest the axis, the rows, and the legend grow before the rows scroll, 560 by default; a
   * selected benchmark's samples open under it.
   */
  maxHeight?: number | undefined;
};

/**
 * Every benchmark's change between two runs as a dot on its 95% interval, on one axis centered on
 * no change, rows grouped by suite and sorted by change. An interval that crosses no change reads
 * as no change. Rows are virtualized, so hundreds stay quick; selecting one shows its samples.
 */
export function BeforeAfter<B extends BeforeAfterBenchmark>({
  benchmarks,
  runs,
  format = formatElapsed,
  actions,
  selected: selectedProp,
  initialSelected,
  onSelect,
  maxHeight = 560,
  ...named
}: BeforeAfterProps<B>): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: GaugeIcon, color: "blue" });
  // A sample in its benchmark's unit.
  const sampleText = (value: number, benchmark: B) => (benchmark.format ?? format)(value);
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const percent = (ratio: number) => formatChange(ratio - 1, clock.region);
  // The column of changes is read down, so each keeps its decimal and they line up.
  const columnPercent = (ratio: number) => formatChange(ratio - 1, clock.region, { fixed: true });
  const [sort, setSort] = useState<BeforeAfterSort>("change");
  const [group, setGroup] = useState(true);
  const [hidden, setHidden] = useState<ReadonlySet<BenchmarkVerdict>>(new Set());
  const [ownSelected, setSelectedId] = useState<string | null>(initialSelected ?? null);
  const selectedId = selectedProp !== undefined ? selectedProp : ownSelected;
  const [header, headerWidth] = useElementWidth<HTMLDivElement>();

  const compared = useMemo(
    () =>
      benchmarks.map((benchmark): ComparedBenchmark<B> => ({
        benchmark,
        comparison: compareBenchmark(benchmark),
      })),
    [benchmarks],
  );
  const domain = useMemo(() => changeDomain(compared), [compared]);
  const rows = useMemo(
    () => beforeAfterRows(compared, { sort, group, hidden }),
    [compared, sort, group, hidden],
  );
  const rowIndex = useMemo(
    () =>
      new Map(
        rows.flatMap((row, index) =>
          row.kind === "benchmark" ? [[row.benchmark.id, index] as const] : [],
        ),
      ),
    [rows],
  );
  const counts = useMemo(() => verdictCounts(compared), [compared]);
  const changeAxis: ChartAxisSpec = useMemo(
    () => ({
      type: "linear",
      ticks: CHANGE_TICKS,
      format: (at) => formatChange(Math.expm1(at), clock.region),
    }),
    [clock.region],
  );
  const selected = compared.find((each) => each.benchmark.id === selectedId) ?? null;

  const layout: ChartRowsLayout<BeforeAfterRow<B>, ComparedBenchmark<B>> = useCallback(
    (laidOut, first, frame) => {
      const [from, to] = domain;
      const perPixel = (to - from) / Math.max(1, frame.width);
      const marks: Array<ChartMark<ComparedBenchmark<B>>> = [];
      for (const tick of axisTicks(changeAxis, domain, frame.width, TICK_GAP, clock)) {
        marks.push({
          kind: "rule",
          axis: "x",
          at: tick.at,
          stroke: tick.at === 0 ? "axis" : "grid",
          layer: "back",
        });
      }
      laidOut.forEach((row, offset) => {
        if (row.kind !== "benchmark") {
          return;
        }
        const top = (first + offset) * frame.rowHeight;
        const middle = top + frame.rowHeight / 2;
        const { comparison } = row;
        const paint: ChartPaint = { color: VERDICTS[comparison.verdict].color };
        const low = Math.log(comparison.low);
        const high = Math.log(comparison.high);
        const at = Math.log(comparison.ratio);
        // The box reaches past the dot, so a narrow interval is as easy to point at as a wide one.
        const reach = (DOT + 2) * perPixel;
        const x0 = Math.min(low, at - reach);
        const x1 = Math.max(high, at + reach);
        marks.push({
          kind: "custom",
          id: row.benchmark.id,
          datum: row,
          box: { x: x0, y: top + 3, w: x1 - x0, h: frame.rowHeight - 6 },
          draw: (ctx, t, theme) => {
            const y = t.y(middle);
            const color = theme.paint(paint);
            const left = t.x(low);
            const right = Math.max(left + BAR, t.x(high));
            ctx.globalAlpha *= comparison.verdict === "same" ? 0.45 : 0.55;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(left, y - BAR / 2, right - left, BAR, BAR / 2);
            ctx.fill();
            ctx.globalAlpha /= comparison.verdict === "same" ? 0.45 : 0.55;
            ctx.beginPath();
            ctx.arc(t.x(at), y, DOT, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = theme.paint("panel");
            ctx.stroke();
          },
        });
      });
      return marks;
    },
    [domain, changeAxis, clock],
  );

  const describe = ({ benchmark, comparison }: ComparedBenchmark<B>): string => {
    const interval = `${percent(comparison.low)} to ${percent(comparison.high)}`;
    return comparison.verdict === "same"
      ? `${benchmark.name}: no change, ${percent(comparison.ratio)} within ${interval}`
      : `${benchmark.name}: ${VERDICTS[comparison.verdict].label.toLowerCase()}, ${percent(comparison.ratio)}, from ${interval}`;
  };

  const select = (each: ComparedBenchmark<B> | null) => {
    setSelectedId(each?.benchmark.id ?? null);
    onSelect?.(each?.benchmark ?? null);
  };
  const markActions = (each: ComparedBenchmark<B>): ReadonlyArray<Action> => [
    {
      group: "primary",
      label: "Show its samples",
      icon: SquaresFourIcon,
      onSelect: () => select(each),
    },
    ...(actions?.(each.benchmark) ?? []),
    copyAction("name", each.benchmark.name),
    copyAction("change", `${each.benchmark.name} ${percent(each.comparison.ratio)}`),
  ];
  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: sort === "change" ? "Sort by name" : "Sort by change",
      icon: sort === "change" ? SortAscendingIcon : SortDescendingIcon,
      onSelect: () => setSort(sort === "change" ? "name" : "change"),
    },
    {
      group: "other",
      label: group ? "Don’t group by suite" : "Group by suite",
      icon: group ? ListIcon : RowsIcon,
      onSelect: () => setGroup(!group),
    },
    {
      group: "other",
      label: hidden.has("same") ? "Show unchanged benchmarks" : "Show only changes",
      icon: hidden.has("same") ? EyeIcon : EyeSlashIcon,
      onSelect: () =>
        setHidden(hidden.has("same") ? new Set() : new Set<BenchmarkVerdict>(["same"])),
    },
  ];

  const suites = new Set(benchmarks.map((benchmark) => benchmark.suite)).size;
  const worst = compared.reduce<ComparedBenchmark<B> | null>(
    (most, each) =>
      each.comparison.verdict === "slower" &&
      (!most || each.comparison.ratio > most.comparison.ratio)
        ? each
        : most,
    null,
  );
  const summary = `${numbers.count(benchmarks.length, "benchmark")} in ${numbers.count(suites, "suite")}, ${runs.after} against ${runs.before}: ${numbers.number(counts.slower)} slower, ${numbers.number(counts.faster)} faster, and ${numbers.number(counts.same)} with no change.${worst ? ` The most slowed is ${worst.benchmark.suite} ${worst.benchmark.name}, ${percent(worst.comparison.ratio)}.` : ""}`;

  const name = (row: BeforeAfterRow<B>): ReactNode => {
    if (row.kind === "suite") {
      return (
        <Group gap={8} wrap="nowrap" style={{ width: "100%", paddingInline: 6, minWidth: 0 }}>
          <Text fz="xs" fw={600} truncate style={{ minWidth: 0 }}>
            {row.suite}
          </Text>
          {VERDICT_ORDER.flatMap((verdict) => {
            if (verdict === "same" || row.counts[verdict] === 0) {
              return [];
            }
            const look = VERDICTS[verdict];
            const VerdictIcon = look.icon;
            return (
              <Group
                key={verdict}
                gap={2}
                wrap="nowrap"
                style={{ color: paintCss({ color: look.color }), flex: "none" }}
                aria-label={`${numbers.number(row.counts[verdict])} ${look.label.toLowerCase()}`}
              >
                <VerdictIcon size={12} weight="bold" />
                <Text span fz="xs" fw={600} c="inherit">
                  {numbers.number(row.counts[verdict])}
                </Text>
              </Group>
            );
          })}
        </Group>
      );
    }
    const { benchmark, comparison } = row;
    const look = VERDICTS[comparison.verdict];
    return (
      <Group
        gap={8}
        wrap="nowrap"
        style={{
          width: "100%",
          height: "100%",
          paddingInline: 6,
          paddingInlineStart: group ? 16 : 6,
          minWidth: 0,
        }}
      >
        <Text
          ff="monospace"
          truncate
          style={{ flex: 1, minWidth: 0, fontSize: "calc(var(--graffiti-chart-font-size) + 1px)" }}
        >
          {benchmark.name}
        </Text>
        <Text
          fw={comparison.verdict === "same" ? 400 : 600}
          style={{
            flex: "none",
            fontSize: "var(--graffiti-chart-font-size)",
            fontVariantNumeric: "tabular-nums",
            color:
              comparison.verdict === "same"
                ? "var(--graffiti-chart-axis)"
                : paintCss({ color: look.color }),
          }}
        >
          {columnPercent(comparison.ratio)}
        </Text>
      </Group>
    );
  };

  const ticks = headerWidth > 0 ? axisTicks(changeAxis, domain, headerWidth, TICK_GAP, clock) : [];
  const axis = (
    <div ref={header} style={{ position: "relative", height: 36, userSelect: "none" }}>
      <Group justify="space-between" wrap="nowrap" style={{ height: 16 }}>
        <Direction icon={ArrowLeftIcon} label="Faster" color={VERDICTS.faster.color} />
        <Direction icon={ArrowRightIcon} label="Slower" color={VERDICTS.slower.color} end />
      </Group>
      {ticks.map((tick) => {
        const left = ((tick.at - domain[0]) / (domain[1] - domain[0])) * headerWidth;
        return (
          <span
            key={tick.at}
            style={{
              position: "absolute",
              top: 18,
              left,
              transform: "translateX(-50%)",
              whiteSpace: "nowrap",
              fontSize: "var(--graffiti-chart-font-size)",
              fontVariantNumeric: "tabular-nums",
              color: "var(--graffiti-chart-axis)",
            }}
          >
            {tick.label}
          </span>
        );
      })}
    </div>
  );

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <ChartRows<BeforeAfterRow<B>, ComparedBenchmark<B>>
        label={label}
        summary={summary}
        rows={rows}
        rowKey={(row) => (row.kind === "suite" ? `suite:${row.suite}` : row.benchmark.id)}
        rowHeight={ROW}
        maxHeight={maxHeight}
        x={{ domain }}
        layout={layout}
        name={name}
        nameWidth={NAMES}
        stackedName={stackedName}
        rowOf={(id) => rowIndex.get(id) ?? -1}
        header={axis}
        footer={
          <ChartLegend
            align="start"
            hidden={hidden}
            onToggle={(next) =>
              setHidden(new Set(VERDICT_ORDER.filter((verdict) => next.has(verdict))))
            }
            items={VERDICT_ORDER.map((verdict) => ({
              id: verdict,
              label: VERDICTS[verdict].label,
              value: numbers.number(counts[verdict]),
              mark: {
                kind: "point",
                color: VERDICTS[verdict].color,
                style: "icon",
                icon: VERDICTS[verdict].icon,
              },
            }))}
          />
        }
        selected={selected?.benchmark.id ?? null}
        onSelect={select}
        onActivate={select}
        navigate={(each, direction) => {
          if (direction === "left" || direction === "right") {
            return null;
          }
          const from = rowIndex.get(each.benchmark.id) ?? -1;
          for (
            let index = from + (direction === "down" ? 1 : -1);
            index >= 0 && index < rows.length;
            index += direction === "down" ? 1 : -1
          ) {
            const row = rows[index];
            if (row?.kind === "benchmark") {
              return row.benchmark.id;
            }
          }
          return null;
        }}
        describe={describe}
        tooltip={({ benchmark, comparison }) => ({
          label: benchmark.name,
          items: [
            {
              id: "change",
              label: VERDICTS[comparison.verdict].label,
              value: percent(comparison.ratio),
              color: paintCss({ color: VERDICTS[comparison.verdict].color }),
              note: `95% interval ${percent(comparison.low)} to ${percent(comparison.high)}`,
            },
            {
              id: "before",
              label: runs.before,
              value: sampleText(comparison.before.mean, benchmark),
              note: numbers.count(comparison.before.n, "sample"),
            },
            {
              id: "after",
              label: runs.after,
              value: sampleText(comparison.after.mean, benchmark),
              note: numbers.count(comparison.after.n, "sample"),
            },
          ],
        })}
        actions={markActions}
        chartActions={chartActions}
      />
      {selected ? (
        <BenchmarkSamples
          compared={selected}
          runs={runs}
          format={(value) => sampleText(value, selected.benchmark)}
          percent={percent}
          onClose={() => select(null)}
        />
      ) : null}
    </ChartCardOrBare>
  );
}

/** Suites head their benchmarks inside their row once names stack on a phone. */
function stackedName(row: BeforeAfterRow<BeforeAfterBenchmark>): ChartRowStackedName {
  return row.kind === "suite" ? "inside" : "line";
}

/** Which way is faster and which slower, over the axis' ends. */
function Direction({
  icon: DirectionIcon,
  label,
  color,
  end = false,
}: {
  icon: Icon;
  label: string;
  color: ChartColor;
  end?: boolean;
}): ReactElement {
  return (
    <Group
      gap={4}
      wrap="nowrap"
      style={{
        flexDirection: end ? "row-reverse" : "row",
        color: paintCss({ color }),
        fontSize: "var(--graffiti-chart-font-size)",
      }}
    >
      <DirectionIcon size={12} weight="bold" />
      <span>{label}</span>
    </Group>
  );
}

/** One sample in the detail's strip. */
interface BenchmarkSample {
  readonly run: "before" | "after";
  readonly index: number;
  readonly value: number;
}

const STRIP_NAMES = 140;

/** A selected benchmark's samples from both runs on one axis, with each run's mean and interval. */
function BenchmarkSamples<B extends BeforeAfterBenchmark>({
  compared,
  runs,
  format,
  percent,
  onClose,
}: {
  compared: ComparedBenchmark<B>;
  runs: BeforeAfterProps<B>["runs"];
  /** A sample in the benchmark's unit. */
  format: (value: number) => string;
  percent: (ratio: number) => string;
  onClose: () => void;
}): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  const { benchmark, comparison } = compared;
  const look = VERDICTS[comparison.verdict];
  const VerdictIcon = look.icon;
  // A benchmark with no samples yet still gets an axis, around zero.
  const all = [...benchmark.before, ...benchmark.after];
  const [low, high] = all.length > 0 ? valueExtent(all) : [0, 0];
  const pad = (high - low || Math.abs(high) || 1) * 0.08;
  const domain: [number, number] = [low - pad, high + pad];
  const lanes = [
    {
      run: "before",
      label: runs.before,
      samples: benchmark.before,
      stats: comparison.before,
      y: 1.5,
    },
    { run: "after", label: runs.after, samples: benchmark.after, stats: comparison.after, y: 0.5 },
  ] as const;
  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<BenchmarkSample>> =>
      lanes.flatMap(({ run, samples, stats, y }) => {
        const paint: ChartPaint = { color: run === "before" ? "gray" : look.color };
        const marks: Array<ChartMark<BenchmarkSample>> = samples.map((value, index) => ({
          kind: "point",
          id: `${run}:${index}`,
          datum: { run, index, value },
          x: value,
          // A steady scatter across the lane, so equal samples don't hide each other.
          y: y + (((index * 0.618) % 1) - 0.5) * 0.5,
          r: 3,
          fill: paint,
          opacity: 0.75,
        }));
        marks.push(
          {
            kind: "rect",
            x: stats.mean - stats.sd,
            w: stats.sd * 2,
            y: y - 0.04,
            h: 0.08,
            fill: paint,
            opacity: 0.35,
            radius: 2,
            layer: "back",
          },
          {
            kind: "rect",
            x: stats.mean,
            w: 0,
            minWidth: 2,
            y: y - 0.36,
            h: 0.72,
            fill: paint,
            radius: 1,
            layer: "front",
          },
        );
        return marks;
      }),
    // The lanes are made from the benchmark and its comparison.
    [benchmark, comparison],
  );
  const copied = lanes
    .map(({ label, samples }) => `${label}: ${samples.map((value) => format(value)).join(", ")}`)
    .join("\n");
  return (
    <Card withBorder padding="var(--graffiti-card-padding)">
      <Stack gap="var(--graffiti-section-heading-gap)">
        <Group gap={8} wrap="wrap" justify="space-between">
          <Group gap={8} wrap="nowrap" style={{ minWidth: 0 }}>
            <Box style={{ color: paintCss({ color: look.color }), display: "flex" }}>
              <VerdictIcon size={16} weight="bold" />
            </Box>
            <Text fz="sm" fw={600} ff="monospace" truncate>
              {benchmark.name}
            </Text>
            <Text fz="xs" c="dimmed" truncate>
              {benchmark.suite}
            </Text>
            <Badge size="xs" tone={look.tone}>
              {look.label}
            </Badge>
          </Group>
          <Group gap={12} wrap="nowrap">
            <Text fz="xs" fw={600} style={{ color: paintCss({ color: look.color }) }}>
              {percent(comparison.ratio)}
            </Text>
            <Text fz="xs" c="dimmed">
              {percent(comparison.low)} to {percent(comparison.high)}
            </Text>
          </Group>
        </Group>
        <Group gap={0} wrap="nowrap" align="stretch">
          <Stack gap={0} style={{ width: STRIP_NAMES, flex: "none", height: 96 - 20 }}>
            {lanes.map(({ run, label, stats }) => (
              <Stack key={run} gap={0} justify="center" style={{ flex: 1, minWidth: 0 }}>
                <Text fz="xs" fw={500} truncate>
                  {label}
                </Text>
                <Text fz="xs" c="dimmed" truncate>
                  {format(stats.mean)}, {numbers.count(stats.n, "sample")}
                </Text>
              </Stack>
            ))}
          </Stack>
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Chart<BenchmarkSample>
              label={`${benchmark.name} samples`}
              summary={`${runs.before}: ${numbers.count(comparison.before.n, "sample")}, mean ${format(comparison.before.mean)}. ${runs.after}: ${numbers.count(comparison.after.n, "sample")}, mean ${format(comparison.after.mean)}.`}
              height={96}
              x={{
                domain,
                spec: { type: "linear", format: (value) => format(value) },
                labels: 20,
                grid: true,
                zoom: true,
              }}
              y={{ domain: [0, 2] }}
              layout={layout}
              describe={(sample) =>
                `${sample.run === "before" ? runs.before : runs.after}, sample ${numbers.number(sample.index + 1)}: ${format(sample.value)}`
              }
              tooltip={(sample) => ({
                label: `Sample ${numbers.number(sample.index + 1)}`,
                items: [
                  {
                    id: "value",
                    label: sample.run === "before" ? runs.before : runs.after,
                    value: format(sample.value),
                    color: paintCss({ color: sample.run === "before" ? "gray" : look.color }),
                  },
                ],
              })}
              actions={(sample) => [copyAction("value", format(sample.value))]}
              chartActions={() => [
                { group: "copy", label: "Copy samples", icon: CopyIcon, copy: copied },
                { group: "other", label: "Close samples", icon: EyeSlashIcon, onSelect: onClose },
              ]}
            />
          </Box>
        </Group>
      </Stack>
    </Card>
  );
}
