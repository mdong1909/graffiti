import type { Action } from "@graffiti/ui/actions";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowsOutLineHorizontalIcon,
  ArrowsOutLineVerticalIcon,
  CheckCircleIcon,
  GitForkIcon,
  TimerIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartLegendItem } from "../ChartLegend.tsx";
import { colorByAction, copyAction, zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartMarkZoom } from "../core/Chart.tsx";
import { formatElapsed } from "../core/format.ts";
import { useElementWidth } from "../core/internal/canvas.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import type { LinkedKind } from "../core/link.tsx";
import { chartVar, paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartBox, ChartMark } from "../core/scene.ts";
import {
  bendCurve,
  boxAround,
  graphEdgeId,
  graphReach,
  graphZoom,
  graphZoomStep,
  neighborBox,
  useGraphView,
} from "../graph/graph.ts";
import { valueExtent } from "../internal/scale.ts";
import { TASK_SIZE, layoutTaskGraph, longestChain, nextTask, relatedTo } from "./taskGraph.ts";
import type {
  TaskGraphDirection,
  TaskGraphEdge,
  TaskGraphNode,
  TaskGraphState,
} from "./taskGraph.ts";

export type { TaskGraphEdge, TaskGraphNode, TaskGraphState } from "./taskGraph.ts";

/** Each state's color, shared by a node's dot, the legend, and the tooltip. */
const STATE_PAINT: Record<TaskGraphState, ChartPaint> = {
  passed: "ok",
  failed: "error",
  running: { color: "blue" },
  waiting: "slow",
  queued: "idle",
};

const CRITICAL: ChartPaint = { color: "grape" };

/** The states in the order the legend and summary list them. */
const STATES: ReadonlyArray<TaskGraphState> = ["passed", "failed", "running", "waiting", "queued"];

type ColorBy = "status" | "duration";

/** Below this width the graph lays out top to bottom. */
const PHONE_WIDTH = 90 * 7;
/** The padding around the graph inside its box, and the tallest the box grows, in pixels. */
const TASK_PAD = 24;
const TASK_TALLEST = 24 * 22;
/** How far in the wheel and keys zoom, as a scale on the graph's own pixels. */
const MAX_SCALE = 4;

export type TaskGraphProps = ChartCardOrLabel & {
  nodes: ReadonlyArray<TaskGraphNode>;
  edges: ReadonlyArray<TaskGraphEdge>;
  /** What each state is called here, in the legend and tooltips: Passed for a job, Needs you for a thread. */
  labels: Partial<Record<TaskGraphState, string>>;
  /** Items before the states in the legend, like the longest chain's color. */
  legend?: ReadonlyArray<ChartLegendItem> | undefined;
  /** A node's own actions (Open the job, Open the thread), added to the shared ones. */
  actions?: ((node: TaskGraphNode) => ReadonlyArray<Action>) | undefined;
  /** The selected node's id, when the page keeps it; the graph keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The node selected to start with, when the graph keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((node: TaskGraphNode | null) => void) | undefined;
  /** What the nodes are to linked charts: `job` for a pipeline, `turn` for workers. */
  linkKind?: LinkedKind | undefined;
};

/**
 * What waits on what, in layers worked out by its own code: a pipeline's jobs, or a coordinator
 * and its workers. Pointing at a node lights everything it waits on and unblocks; the longest
 * chain by time is drawn heavier in grape. Nodes and edges scale with zoom.
 */
export function TaskGraph({
  nodes,
  edges,
  labels,
  legend,
  actions,
  selected: selectedProp,
  initialSelected,
  onSelect,
  linkKind = "node",
  ...named
}: TaskGraphProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: GitForkIcon, color: "violet" });
  const [box, width] = useElementWidth<HTMLDivElement>();
  const phone = width > 0 && width < PHONE_WIDTH;
  const [picked, setPicked] = useState<TaskGraphDirection | null>(null);
  const direction: TaskGraphDirection = picked ?? (phone ? "down" : "right");
  const [colorBy, setColorBy] = useState<ColorBy>("status");
  const [only, setOnly] = useState<{ id: string; way: "up" | "down" } | null>(null);
  // Kept here as well as passed to the chart, since the view opens on the selected task.
  const [selected, setSelected] = useChartSelection(selectedProp, initialSelected);

  const graph = useMemo(() => layoutTaskGraph(nodes, edges, direction), [nodes, edges, direction]);
  const chain = useMemo(() => longestChain(nodes, edges), [nodes, edges]);
  const shown = useMemo(() => (only ? graphReach(only.id, edges, only.way) : null), [only, edges]);
  const longest = Math.max(1, valueExtent(nodes, (node) => node.ms)[1]);
  const boxOf = useCallback(
    (id: string): ChartBox | undefined => {
      const at = graph.byId.get(id);
      return at && { x: at.x, y: at.y, w: TASK_SIZE.w, h: TASK_SIZE.h };
    },
    [graph],
  );
  // A graph wider or taller than its box opens on the selected task, or else on its first layer.
  const firstLayer = useMemo(
    () =>
      boxAround(
        graph.placed
          .filter((each) => each.layer === 0)
          .map(({ x, y }) => ({ x, y, w: TASK_SIZE.w, h: TASK_SIZE.h })),
      ),
    [graph],
  );
  const view = useGraphView(graph, width, {
    pad: TASK_PAD,
    tallest: TASK_TALLEST,
    maxScale: MAX_SCALE,
    basis: direction,
    focus: (selected === null ? undefined : boxOf(selected)) ?? firstLayer,
  });

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<TaskGraphNode>> => {
      // Lines and heads are drawn at the zoom's size; the cards scale exactly.
      const k = graphZoom(frame);
      const marks: Array<ChartMark<TaskGraphNode>> = [];
      for (const edge of edges) {
        const from = boxOf(edge.from);
        const to = boxOf(edge.to);
        if (!from || !to) {
          continue;
        }
        const critical = chain.ids.has(edge.from) && chain.ids.has(edge.to);
        const hidden = shown !== null && !(shown.has(edge.from) && shown.has(edge.to));
        marks.push({
          kind: "path",
          id: graphEdgeId(edge),
          fades: true,
          opacity: hidden ? 0.08 : 1,
          points: bendCurve(from, to, direction === "right" ? "x" : "y"),
          curve: "bezier",
          stroke: critical ? CRITICAL : "idle",
          lineWidth: (critical ? 2.5 : 1.25) * k,
          arrow: "filled",
        });
      }
      for (const { node, x, y } of graph.placed) {
        const critical = chain.ids.has(node.id);
        const failed = node.state === "failed";
        const heat = colorBy === "duration" && !failed ? node.ms / longest : null;
        // A node a filter leaves out is drawn faded for context, and has no id, so the pointer and
        // the keys pass over it.
        const out = shown !== null && !shown.has(node.id);
        marks.push({
          kind: "card",
          id: out ? undefined : node.id,
          datum: node,
          opacity: out ? 0.12 : 1,
          x,
          y,
          w: TASK_SIZE.w,
          h: TASK_SIZE.h,
          fill: heat !== null ? { heat } : failed ? { color: "red", part: "fill" } : "panel",
          stroke: failed ? { color: "red", part: "edge" } : critical ? CRITICAL : "grid",
          lineWidth: critical ? 2 : 1,
          title: node.label,
          font: "mono",
          dot: STATE_PAINT[node.state],
          detail: [node.ms > 0 ? formatElapsed(node.ms) : (labels[node.state] ?? ""), node.sub]
            .filter(Boolean)
            .join("  "),
          ink: heat === null ? undefined : heat > 0.6 ? "panel" : "text",
        });
      }
      return marks;
    },
    [edges, graph, boxOf, direction, chain, shown, colorBy, longest, labels],
  );

  // Zooming to a task shows it with what it waits on and what it unblocks.
  const zoomTo = (id: string, chart: ChartMarkZoom) => chart.zoomTo(neighborBox(id, edges, boxOf));

  const chartActions = (): Array<Action> => [
    colorByAction(
      colorBy,
      [
        { value: "status", label: "Status", icon: CheckCircleIcon },
        { value: "duration", label: "Duration", icon: TimerIcon },
      ],
      setColorBy,
    ),
    direction === "right"
      ? {
          group: "other",
          label: "Lay out top to bottom",
          icon: ArrowsOutLineVerticalIcon,
          onSelect: () => setPicked("down"),
        }
      : {
          group: "other",
          label: "Lay out left to right",
          icon: ArrowsOutLineHorizontalIcon,
          onSelect: () => setPicked("right"),
        },
    ...(only
      ? [
          {
            group: "other" as const,
            label: "Show everything",
            icon: TreeStructureIcon,
            onSelect: () => setOnly(null),
          },
        ]
      : []),
  ];

  const nodeMenu = (node: TaskGraphNode, chart: ChartMarkZoom): ReadonlyArray<Action> => [
    zoomToAction(() => zoomTo(node.id, chart)),
    ...(actions?.(node) ?? []),
    copyAction("name", node.label),
    {
      group: "other",
      label: "Show upstream only",
      icon: ArrowLeftIcon,
      onSelect: () => setOnly({ id: node.id, way: "up" }),
    },
    {
      group: "other",
      label: "Show downstream only",
      icon: ArrowRightIcon,
      onSelect: () => setOnly({ id: node.id, way: "down" }),
    },
  ];

  const stateLabel = (state: TaskGraphState) => labels[state] ?? state;
  const counts = STATES.flatMap((state) => {
    const count = nodes.filter((node) => node.state === state).length;
    return count > 0 ? [`${count} ${stateLabel(state).toLowerCase()}`] : [];
  });
  const chainNodes = graph.placed.filter((each) => chain.ids.has(each.node.id));
  const first = chainNodes[0]?.node.label;
  const last = chainNodes.at(-1)?.node.label;
  const summary = `${nodes.length} tasks in ${graph.layers} layers: ${counts.join(", ")}.${
    first && last && first !== last
      ? ` The longest chain runs from ${first} to ${last} and takes ${formatElapsed(chain.ms)}.`
      : ""
  }`;

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <ChartLegend
        align="start"
        items={[
          ...(legend ?? []),
          ...STATES.flatMap((state) => {
            const label = labels[state];
            return label ? [{ id: state, label, color: paintCss(STATE_PAINT[state]) }] : [];
          }),
        ]}
      />
      <div ref={box}>
        {width > 0 ? (
          <Chart<TaskGraphNode>
            {...view}
            label={label}
            summary={summary}
            width={width}
            layout={layout}
            detail={(shownView) => graphZoomStep(shownView, width)}
            describe={(node) =>
              `${node.label}, ${stateLabel(node.state)}${node.ms > 0 ? `, ${formatElapsed(node.ms)}` : ""}`
            }
            tooltip={(node) => {
              const waits = edges.filter((edge) => edge.to === node.id).length;
              const unblocks = edges.filter((edge) => edge.from === node.id).length;
              return {
                label: node.label,
                items: [
                  {
                    id: "state",
                    label: stateLabel(node.state),
                    value: node.ms > 0 ? formatElapsed(node.ms) : undefined,
                    color: paintCss(STATE_PAINT[node.state]),
                  },
                  { id: "edges", label: `Waits on ${waits}, unblocks ${unblocks}` },
                  ...(chain.ids.has(node.id)
                    ? [{ id: "chain", label: "On the longest chain", color: paintCss(CRITICAL) }]
                    : []),
                ],
              };
            }}
            actions={nodeMenu}
            chartActions={chartActions}
            related={(node) => relatedTo(node.id, edges)}
            link={(node) => ({ kind: linkKind, id: node.id, label: node.label })}
            selected={selected}
            onSelect={(node) => {
              setSelected(node?.id ?? null);
              onSelect?.(node);
            }}
            onActivate={(node, chart) => zoomTo(node.id, chart)}
            navigate={(node, key) => nextTask(graph, edges, node.id, key, direction, shown)}
            style={{ background: chartVar("empty"), borderRadius: "var(--mantine-radius-md)" }}
          />
        ) : (
          <div style={{ height: view.height }} />
        )}
      </div>
    </ChartCardOrBare>
  );
}
