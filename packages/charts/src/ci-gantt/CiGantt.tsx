import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Text } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  GitBranchIcon,
  HourglassIcon,
  KanbanIcon,
  ListMagnifyingGlassIcon,
  PathIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { colorByAction, copyAction, zoomToAction } from "../core/actions.ts";
import type { ChartColorByOption } from "../core/actions.ts";
import type { ChartTip } from "../core/Chart.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsLayout } from "../core/ChartRows.tsx";
import { formatElapsed } from "../core/format.ts";
import { useChartLink, useLinked } from "../core/link.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { inkOn, paintCss, rowBarPaint } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartTreeRow } from "../core/rows.ts";
import type { ChartMark } from "../core/scene.ts";
import { useScopedTime } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { padInterval } from "../core/transform.ts";
import { useChartTree } from "../core/tree.ts";
import { durationLabel } from "../trace-waterfall/durationLabel.ts";
import {
  criticalJobs,
  ganttChildren,
  ganttKey,
  ganttTree,
  nodeRange,
  pipelineStages,
} from "./pipeline.ts";
import type { GanttItem, GanttNode, JobState, PipelineJob, PipelineStage } from "./pipeline.ts";

export type { JobState, PipelineJob, PipelineStage, PipelineStep } from "./pipeline.ts";

const ROW = 24;
const BAR = 16;
const NAMES = 216;
const VIEW_ROWS = 28;

/** What color means on the Gantt's bars. */
export type JobColorBy = "stage" | "status" | "duration";

const COLOR_BY: ReadonlyArray<ChartColorByOption<JobColorBy>> = [
  { value: "stage", label: "Stage", icon: KanbanIcon },
  { value: "status", label: "Status", icon: CheckCircleIcon },
  { value: "duration", label: "Duration", icon: TimerIcon },
];

/** Each state's words, its color on the canvas, and its dot's color beside the job's name. */
const JOB_STATES: Record<JobState, { label: string; paint: ChartPaint; dot: MantineColor }> = {
  passed: { label: "Passed", paint: "ok", dot: "positive" },
  failed: { label: "Failed", paint: "error", dot: "red" },
  running: { label: "Running", paint: { color: "blue" }, dot: "blue" },
  queued: { label: "Queued", paint: "idle", dot: "gray" },
};

/**
 * A run's Gantt, named by a `card` (its branch, number, and commit as the title; a branch mark,
 * blue, unless the card names another) or by a `label` alone, drawn bare.
 */
export type CiGanttProps = CiGanttOwnProps & ChartCardOrLabel;

interface CiGanttOwnProps {
  stages: ReadonlyArray<PipelineStage>;
  jobs: ReadonlyArray<PipelineJob>;
  /** How long each job took in the run before, by job id; offers Compare with the previous run. */
  previous?: ReadonlyMap<string, number> | undefined;
  /** When the run started on the wall clock, so linked charts line its jobs up with theirs. */
  startedAt?: number | undefined;
  /** Jobs whose steps start open. */
  initialOpen?: ReadonlyArray<string> | undefined;
  /** Offers Retry job… in a job's menu; the app confirms and retries it. */
  onRetry?: ((job: PipelineJob) => void) | undefined;
  /** The selected job's id, when the page keeps the selection; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The job selected to start with, its steps open, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  /**
   * The job a picked row belongs to (a step's job when a step is picked), or null once it's let
   * go, so `selected={job?.id ?? null}` round-trips.
   */
  onSelect?: ((job: PipelineJob | null) => void) | undefined;
  /** A job's own links and actions (its logs in the CI tool), in its menu and its steps' menus. */
  actions?: ((job: PipelineJob) => ReadonlyArray<Action>) | undefined;
  /** More items for the card's ⋯ menu. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
}

/**
 * A pipeline run as a Gantt: stages with their jobs, and an open job's steps, on an elapsed time
 * axis. Time spent waiting for a runner is striped before each job, a retry sits beside the
 * attempt that failed, and the critical path is on by default. Only the rows on screen are laid
 * out, so a monorepo's run of thousands of steps scrolls as easily as ten jobs. Inside a
 * `ChartLink` it shares hover and selection; inside a `TimeSync`, its view.
 */
export function CiGantt(props: CiGanttProps): ReactElement {
  const { jobs } = props;
  const stages = useMemo(() => pipelineStages(props.stages, jobs), [props.stages, jobs]);
  const [colorBy, setColorBy] = useState<JobColorBy>("stage");
  const [showQueued, setShowQueued] = useState(true);
  const [showCritical, setShowCritical] = useState(true);
  const [compare, setCompare] = useState(false);
  const linked = useLinked();
  const numbers = numberFormats(useTimeClock().region);
  const end = useMemo(() => jobs.reduce((latest, job) => Math.max(latest, job.end), 0), [jobs]);
  const critical = useMemo(() => criticalJobs(jobs), [jobs]);
  const steps = jobs.reduce((sum, job) => sum + (job.steps?.length ?? 0), 0);
  const toggleCompare = props.previous ? () => setCompare((current) => !current) : undefined;
  const named = resolveChartCard(props, { icon: GitBranchIcon, color: "blue" });

  const menu = (): ReadonlyArray<Action> => [
    colorByAction(colorBy, COLOR_BY, setColorBy),
    {
      group: "other",
      label: showQueued ? "Hide queued time" : "Show queued time",
      icon: HourglassIcon,
      onSelect: () => setShowQueued(!showQueued),
    },
    {
      group: "other",
      label: showCritical ? "Stop highlighting the critical path" : "Highlight the critical path",
      icon: PathIcon,
      onSelect: () => setShowCritical(!showCritical),
    },
    ...(toggleCompare ? [compareAction(compare, toggleCompare)] : []),
    ...(props.chartActions?.() ?? []),
  ];

  return (
    <TimeScope full={{ from: 0, to: end * 1.02 }} clock="elapsed">
      <ChartCardOrBare
        card={named.card}
        actions={menu}
        end={
          <Text
            fz="xs"
            c="dimmed"
            style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
          >
            {formatElapsed(end)}
          </Text>
        }
      >
        <Group gap="md" wrap="wrap">
          <Text fz="xs" c="dimmed">
            {numbers.number(jobs.length)} jobs, {numbers.number(steps)} steps,{" "}
            {numbers.number(critical.size)} on the critical path
          </Text>
          <ChartLegend
            align="start"
            items={stages
              .filter((stage) => jobs.some((job) => job.stage === stage.id))
              .map((stage) => ({
                id: stage.id,
                label: stage.label,
                mark: { kind: "bar", color: stage.color },
              }))}
          />
        </Group>
        <Gantt
          {...props}
          stages={stages}
          end={end}
          critical={critical}
          colorBy={colorBy}
          showQueued={showQueued}
          showCritical={showCritical}
          compare={compare && props.previous !== undefined}
          onCompare={toggleCompare}
          linked={linked}
          chartMenu={menu}
          label={named.label}
        />
      </ChartCardOrBare>
    </TimeScope>
  );
}

/** A job's name, or a step's under its job's. */
function itemName(item: GanttItem): string {
  return item.kind === "job" ? item.job.name : `${item.job.name}: ${item.name}`;
}

function compareAction(comparing: boolean, onSelect: () => void): Action {
  return {
    group: "other",
    label: comparing ? "Stop comparing" : "Compare with the previous run",
    icon: ClockCounterClockwiseIcon,
    onSelect,
  };
}

/** A job's bar: its fill, its outline, the edge it gets on the critical path instead, and its label's ink. */
interface JobColors {
  readonly fill: ChartPaint;
  readonly outline: ChartPaint | undefined;
  readonly edge: ChartPaint;
  readonly ink: ChartPaint;
}

/** A job's fill, edge, and ink, by what color means right now. Failed jobs are always red. */
function jobColors(
  job: PipelineJob,
  colorBy: JobColorBy,
  stage: PipelineStage | undefined,
  longest: number,
): JobColors {
  if (job.state === "failed" || colorBy === "stage") {
    const color = job.state === "failed" ? "red" : (stage?.color ?? "gray");
    const bar = rowBarPaint(color);
    return {
      fill: bar.fill,
      outline: bar.stroke,
      edge: { color, part: "edge" },
      ink: inkOn(bar.fill),
    };
  }
  if (colorBy === "status") {
    const bar = rowBarPaint("gray");
    return {
      fill: bar.fill,
      outline: bar.stroke,
      edge: JOB_STATES[job.state].paint,
      ink: "text",
    };
  }
  const amount = longest > 0 ? (job.end - job.start) / longest : 0;
  return {
    fill: { heat: amount },
    outline: undefined,
    edge: "focus",
    ink: inkOn({ heat: amount }),
  };
}

function Gantt({
  stages,
  jobs,
  previous,
  startedAt = 0,
  initialOpen,
  initialSelected,
  onSelect,
  onRetry,
  actions,
  end,
  critical,
  colorBy,
  showQueued,
  showCritical,
  compare,
  onCompare,
  linked,
  chartMenu,
  label,
  ...props
}: CiGanttOwnProps & {
  label: string;
  end: number;
  critical: ReadonlySet<string>;
  colorBy: JobColorBy;
  showQueued: boolean;
  showCritical: boolean;
  compare: boolean;
  onCompare: (() => void) | undefined;
  linked: boolean;
  chartMenu: () => ReadonlyArray<Action>;
}): ReactElement {
  // It renders only inside its own TimeScope, so the time is always there.
  const sync = useScopedTime();
  const link = useChartLink();
  const numbers = numberFormats(useTimeClock().region);
  const [ownSelected, setOwnSelected] = useState<string | null>(initialSelected ?? null);
  const selected = props.selected !== undefined ? props.selected : ownSelected;
  // Jobs start folded, but for those asked to start open and the one selected to start with.
  const tree = useChartTree({
    roots: useMemo(() => ganttTree(stages, jobs), [stages, jobs]),
    children: ganttChildren,
    id: ganttKey,
    initialCollapsed: () => {
      const open = new Set([...(initialOpen ?? []), ...(initialSelected ? [initialSelected] : [])]);
      return new Set(jobs.flatMap((job) => (open.has(job.id) ? [] : [job.id])));
    },
  });
  const { rows } = tree;
  const stageOf = useMemo(() => new Map(stages.map((stage) => [stage.id, stage])), [stages]);
  const longest = useMemo(
    () => jobs.reduce((most, job) => Math.max(most, job.end - job.start), 0),
    [jobs],
  );

  const thing = (item: GanttItem): LinkedThing => {
    const range = nodeRange(item);
    return {
      kind: "job",
      id: item.key,
      label: itemName(item),
      at: startedAt + range.from,
      range: { from: startedAt + range.from, to: startedAt + range.to },
    };
  };

  const layout: ChartRowsLayout<ChartTreeRow<GanttNode>, GanttItem> = useCallback(
    (slice, first, frame) => {
      const marks: Array<ChartMark<GanttItem>> = [];
      slice.forEach((row, offset) => {
        const node = row.node;
        const y = (first + offset) * frame.rowHeight;
        const middle = y + frame.rowHeight / 2;
        if (node.kind === "stage") {
          marks.push({
            kind: "rect",
            x: node.from,
            w: node.to - node.from,
            y: middle - 1,
            h: 2,
            fill: { color: node.stage.color },
            opacity: 0.5,
          });
          return;
        }
        const job = node.job;
        const opacity = showCritical && !critical.has(job.id) ? 0.55 : 1;
        const stage = stageOf.get(job.stage);
        if (node.kind === "step") {
          marks.push({
            kind: "rect",
            id: node.key,
            datum: node,
            x: node.from,
            w: node.to - node.from,
            y: middle - BAR / 4,
            h: BAR / 2,
            radius: 3,
            minWidth: 2,
            fill: node.failed ? "error" : { color: stage?.color ?? "gray" },
            opacity: opacity * 0.75,
            fades: false,
          });
          return;
        }
        const top = y + (frame.rowHeight - BAR) / 2;
        const onPath = showCritical && critical.has(job.id);
        const colors = jobColors(job, colorBy, stage, longest);
        if (showQueued && job.start > job.queued) {
          marks.push({
            kind: "rect",
            x: job.queued,
            w: job.start - job.queued,
            y: top + 2,
            h: BAR - 4,
            minWidth: 0,
            hatch: true,
            opacity,
          });
        }
        marks.push({
          kind: "rect",
          id: node.key,
          datum: node,
          x: job.start,
          w: job.end - job.start,
          y: top,
          h: BAR,
          radius: 3,
          minWidth: 2,
          fill: colors.fill,
          stroke: onPath ? colors.edge : colors.outline,
          lineWidth: onPath ? 1.5 : 1,
          opacity,
          fades: false,
        });
        const before = previous?.get(job.id);
        if (compare && before !== undefined) {
          marks.push({
            kind: "rect",
            x: job.start,
            w: before,
            y: top - 2.5,
            h: BAR + 5,
            radius: 3,
            minWidth: 2,
            stroke: "cursor-line",
            dash: [3, 2],
            lineWidth: 1,
            opacity,
          });
        }
        if (onPath) {
          marks.push({
            kind: "rect",
            x: job.start,
            w: job.end - job.start,
            y: top + BAR - 3,
            h: 3,
            minWidth: 2,
            fill: { color: "grape" },
          });
        }
        marks.push(
          durationLabel({
            text: formatElapsed(job.end - job.start),
            from: job.start,
            to: job.end,
            top,
            height: BAR,
            ink: colors.ink,
            before: job.queued,
            opacity,
          }),
        );
      });
      return marks;
    },
    [critical, showCritical, showQueued, compare, previous, colorBy, stageOf, longest],
  );

  // The selected job shows its steps. Picking it again comes as null rather than the job, so the
  // steps follow the selection: shown when a job is picked, hidden when it's let go.
  const select = (item: GanttItem | null) => {
    const was = selected === null ? undefined : rows[tree.rowOf(selected)]?.node;
    setOwnSelected(item?.key ?? null);
    onSelect?.(item?.job ?? null);
    if (item?.kind === "job") {
      tree.setOpen(item.key, true);
    } else if (item === null && was?.kind === "job") {
      tree.setOpen(was.key, false);
    }
  };

  const actionsFor = (item: GanttItem): ReadonlyArray<Action> => [
    zoomToAction(() => {
      const range = nodeRange(item);
      const [from, to] = padInterval([range.from, range.to]);
      sync.setView({ from, to });
    }),
    ...(linked
      ? [
          {
            group: "open",
            label: "Show its log lines",
            icon: ListMagnifyingGlassIcon,
            onSelect: () => {
              setOwnSelected(item.key);
              onSelect?.(item.job);
              link.select(thing(item));
            },
          } satisfies Action,
        ]
      : []),
    ...(actions?.(item.job) ?? []),
    copyAction(item.kind === "job" ? "job name" : "step name", itemName(item)),
    ...(item.kind === "job" && onRetry
      ? [
          {
            group: "other",
            label: "Retry job",
            icon: ArrowClockwiseIcon,
            asks: true,
            onSelect: () => onRetry(item.job),
          } satisfies Action,
        ]
      : []),
    ...(onCompare ? [compareAction(compare, onCompare)] : []),
  ];

  const describe = (item: GanttItem) => {
    if (item.kind === "step") {
      return `${itemName(item)}, ${formatElapsed(item.to - item.from)}${item.failed ? ", failed" : ""}`;
    }
    const job = item.job;
    return `${job.name}${(job.attempt ?? 1) > 1 ? `, attempt ${job.attempt}` : ""}, ${JOB_STATES[job.state].label}, ${formatElapsed(job.end - job.start)}, queued ${formatElapsed(job.start - job.queued)}${critical.has(job.id) ? ", on the critical path" : ""}`;
  };

  const tooltip = (item: GanttItem): ChartTip => {
    if (item.kind === "step") {
      return {
        label: item.name,
        items: [
          {
            id: "duration",
            label: item.failed ? "Failed" : item.job.name,
            value: formatElapsed(item.to - item.from),
            color: item.failed ? paintCss("error") : undefined,
          },
        ],
      };
    }
    const job = item.job;
    const before = previous?.get(job.id);
    return {
      label: `${job.name}${(job.attempt ?? 1) > 1 ? `, attempt ${job.attempt}` : ""}`,
      items: [
        {
          id: "state",
          label: JOB_STATES[job.state].label,
          value: formatElapsed(job.end - job.start),
          color: paintCss(JOB_STATES[job.state].paint),
        },
        { id: "queued", label: "Queued", value: formatElapsed(job.start - job.queued) },
        ...(compare && before !== undefined
          ? [{ id: "last", label: "Last run", value: formatElapsed(before) }]
          : []),
        ...(job.runner ? [{ id: "runner", label: "Runner", value: job.runner }] : []),
        ...(critical.has(job.id)
          ? [{ id: "critical", label: "On the critical path", color: paintCss({ color: "grape" }) }]
          : []),
      ],
    };
  };

  // Another chart's pick, as a band across the bars; this chart's own shows as its row.
  const picked = link.selected && link.selected.id !== selected ? link.selected.range : undefined;
  const failed = jobs.filter((job) => job.state === "failed").length;
  const slowest = jobs.reduce<PipelineJob | undefined>(
    (most, job) => (!most || job.end - job.start > most.end - most.start ? job : most),
    undefined,
  );

  return (
    <ChartRows<ChartTreeRow<GanttNode>, GanttItem>
      label={label}
      summary={`${numbers.number(jobs.length)} jobs over ${formatElapsed(end)}${slowest ? `; the longest is ${slowest.name} at ${formatElapsed(slowest.end - slowest.start)}` : ""}; ${failed === 0 ? "none failed" : `${numbers.number(failed)} failed`}; ${numbers.number(critical.size)} on the critical path.`}
      rows={rows}
      rowKey={(row) => row.node.key}
      rowHeight={ROW}
      maxHeight={VIEW_ROWS * ROW}
      header={<TimeAxis />}
      x={{
        domain: [0, end * 1.02],
        spec: { type: "time", clock: "elapsed", origin: 0 },
        zoom: true,
        grid: true,
      }}
      layout={layout}
      nameWidth={NAMES}
      name={(row) => (
        <GanttName
          node={row.node}
          dim={showCritical && row.node.kind !== "stage" && !critical.has(row.node.job.id)}
          actions={row.node.kind === "stage" ? undefined : actionsFor.bind(null, row.node)}
        />
      )}
      tree={tree}
      selectableRows
      rowOf={tree.rowOf}
      linkedRows={link.hovered ? [link.hovered.id] : undefined}
      describe={describe}
      tooltip={tooltip}
      actions={actionsFor}
      chartActions={chartMenu}
      link={thing}
      selected={selected}
      onSelect={select}
      // Enter selects, which shows or hides a job's steps, rather than zooming to it.
      onActivate={() => undefined}
      navigate={(item, direction) => {
        const index = tree.rowOf(item.key);
        if (direction === "up" || direction === "down") {
          const step = direction === "down" ? 1 : -1;
          let next = index + step;
          while (rows[next]?.node.kind === "stage") {
            next += step;
          }
          return rows[next]?.node.key ?? null;
        }
        if (item.kind === "job") {
          tree.setOpen(item.key, direction === "right");
        }
        return item.key;
      }}
      overlay={(ctx, transform, theme) => {
        if (picked) {
          const from = transform.x(picked.from - startedAt);
          ctx.fillStyle = theme.paint("selection");
          ctx.fillRect(from, 0, transform.x(picked.to - startedAt) - from, transform.height);
        }
      }}
    />
  );
}

/** A row's name: a stage's heading, a job with its state and retry, or a step. */
function GanttName({
  node,
  dim,
  actions,
}: {
  node: GanttNode;
  dim: boolean;
  actions: (() => ReadonlyArray<Action>) | undefined;
}): ReactElement {
  let content: ReactNode;
  if (node.kind === "stage") {
    content = (
      <>
        <span
          aria-hidden
          style={{
            width: 8,
            height: 8,
            flex: "none",
            borderRadius: "var(--mantine-radius-xl)",
            cornerShape: "round",
            background: paintCss({ color: node.stage.color }),
          }}
        />
        <Text fz="xs" fw={600} truncate style={{ minWidth: 0 }}>
          {node.stage.label}
        </Text>
        <Text fz="xs" c="dimmed" style={{ flex: "none", fontVariantNumeric: "tabular-nums" }}>
          {formatElapsed(node.to - node.from)}
        </Text>
      </>
    );
  } else if (node.kind === "job") {
    content = (
      <>
        <StatusDot
          color={JOB_STATES[node.job.state].dot}
          size={8}
          label={JOB_STATES[node.job.state].label}
        />
        <Text ff="monospace" fz="xs" truncate style={{ flex: 1, minWidth: 0, userSelect: "text" }}>
          {node.job.name}
        </Text>
        {(node.job.attempt ?? 1) > 1 ? (
          <Badge size="xs" tone="neutral">
            Retry
          </Badge>
        ) : null}
      </>
    );
  } else {
    content = (
      <Text
        ff="monospace"
        fz="xs"
        c={node.failed ? "red" : "dimmed"}
        truncate
        style={{ flex: 1, minWidth: 0, userSelect: "text" }}
      >
        {node.name}
      </Text>
    );
  }
  const body = (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        width: "100%",
        minWidth: 0,
        paddingRight: 8,
        opacity: dim ? 0.6 : 1,
      }}
    >
      {content}
    </span>
  );
  return actions ? (
    <ContextMenu actions={actions} label="Job">
      {body}
    </ContextMenu>
  ) : (
    body
  );
}
