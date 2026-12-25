import type { Clock } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Mark } from "@graffiti/ui/Mark";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Card, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import {
  ArrowLineLeftIcon,
  ArrowLineRightIcon,
  ArrowsCounterClockwiseIcon,
  GaugeIcon,
  GraphIcon,
  HeartbeatIcon,
  LightningIcon,
  LineSegmentsIcon,
  TreeStructureIcon,
  WarningIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardMark, ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { colorByAction, copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame } from "../core/Chart.tsx";
import { formatElapsed, formatPercent } from "../core/format.ts";
import { useElementWidth } from "../core/internal/canvas.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import {
  bendCurve,
  graphEdgeId,
  graphReach,
  graphStep,
  graphZoom,
  graphZoomStep,
  neighborBox,
  useGraphView,
} from "../graph/graph.ts";
import type { GraphKeys } from "../graph/graph.ts";
import { valueExtent } from "../internal/scale.ts";
import {
  SERVICE_HEALTH,
  edgeState,
  edgeWidth,
  formatRate,
  logAmount,
  mapSize,
  neighborFor,
  neighborsOf,
  nodeBox,
} from "./serviceMap.ts";
import type {
  ServiceMapColorBy,
  ServiceMapEdge,
  ServiceMapNode,
  ServiceMapWidthBy,
} from "./serviceMap.ts";

export type { ServiceHealth, ServiceMapEdge, ServiceMapNode } from "./serviceMap.ts";

/** A mark on the map: a service's card, or a call between two. */
export type ServiceMapDatum =
  | { readonly kind: "node"; readonly node: ServiceMapNode }
  | { readonly kind: "edge"; readonly edge: ServiceMapEdge };

const COLOR_OPTIONS = [
  { value: "health" as const, label: "Health", icon: HeartbeatIcon },
  { value: "latency" as const, label: "Latency", icon: GaugeIcon },
  { value: "rate" as const, label: "Rate", icon: LightningIcon },
];

/** How far in the map zooms, as a scale on its own pixels. */
const MAX_SCALE = 3;
/** The room around the map inside its box, in pixels. */
const MAP_PAD = 16;

function describeNode(node: ServiceMapNode, region: Clock["region"]): string {
  return `${node.label}, ${SERVICE_HEALTH[node.state].label}, ${formatRate(node.rate, region)}, p99 ${formatElapsed(node.p99)}`;
}

/**
 * How a service map is named: its card (whose color also tints a healthy service's icon), or a
 * label alone, as "Checkout, last 15 minutes".
 */
export type ServiceMapProps = ChartCardOrLabel & {
  nodes: ReadonlyArray<ServiceMapNode>;
  edges: ReadonlyArray<ServiceMapEdge>;
  /** A service's own actions (Show its traces, Open its page), before Copy name. */
  actions?: ((node: ServiceMapNode) => ReadonlyArray<Action>) | undefined;
  /** The selected service's id, when the page keeps it; the map keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The service selected to start with, when the map keeps its own selection. */
  initialSelected?: string | null | undefined;
  /** The service picked; picking a call picks the service it calls. */
  onSelect?: ((node: ServiceMapNode | null) => void) | undefined;
};

const SERVICE_MAP_MARK: ChartCardMark = { icon: GraphIcon, color: "cyan" };

/**
 * What calls what across a system, laid out left to right from each service's place on a grid,
 * with each call's rate as an edge's width and its errors as its color. Pointing at a service
 * lights what it calls and what calls it; selecting one lists its callers and calls below.
 */
export function ServiceMap({
  nodes,
  edges,
  actions,
  selected,
  initialSelected,
  onSelect,
  ...named
}: ServiceMapProps): ReactElement {
  const { card, label } = resolveChartCard(named, SERVICE_MAP_MARK);
  // A healthy service's icon takes the card's color.
  const color = card?.color ?? SERVICE_MAP_MARK.color;
  const [box, width] = useElementWidth<HTMLDivElement>();
  const { region } = useTimeClock();
  const [colorBy, setColorBy] = useState<ServiceMapColorBy>("health");
  const [widthBy, setWidthBy] = useState<ServiceMapWidthBy>("rate");
  const [only, setOnly] = useState<string | null>(null);
  const [selectedId, setOwnSelected] = useChartSelection(selected, initialSelected);
  const select = (node: ServiceMapNode | null) => {
    setOwnSelected(node?.id ?? null);
    onSelect?.(node);
  };

  const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const shown = useMemo(() => (only ? graphReach(only, edges, "down") : null), [only, edges]);
  const shownNodes = useMemo(
    () => (shown ? nodes.filter((node) => shown.has(node.id)) : nodes),
    [nodes, shown],
  );
  const shownEdges = useMemo(
    () => (shown ? edges.filter((edge) => shown.has(edge.from) && shown.has(edge.to)) : edges),
    [edges, shown],
  );

  // The scales colors and widths read, from the whole system so filtering doesn't shift them.
  const scales = useMemo(() => {
    const rates = [...nodes.map((node) => node.rate), ...edges.map((edge) => edge.rate)];
    return {
      rate: valueExtent(rates),
      p99: valueExtent(nodes, (node) => node.p99),
      mostRate: Math.max(0, valueExtent(edges, (edge) => edge.rate)[1]),
      mostErrors: Math.max(0, valueExtent(edges, (edge) => edge.errors)[1]),
    };
  }, [nodes, edges]);

  const nodePaint = useCallback(
    (node: ServiceMapNode, by: ServiceMapColorBy): ChartPaint =>
      by === "latency"
        ? { heat: logAmount(node.p99, ...scales.p99) }
        : by === "rate"
          ? { heat: logAmount(node.rate, ...scales.rate) }
          : node.state === "ok"
            ? { color }
            : SERVICE_HEALTH[node.state].paint,
    [scales, color],
  );
  const edgePaint = useCallback(
    (edge: ServiceMapEdge, by: ServiceMapColorBy): ChartPaint => {
      const state = edgeState(edge.errors);
      // Errors stay red whatever the colors mean.
      if (state === "failing") {
        return "error";
      }
      if (by === "latency") {
        return { heat: logAmount(byId.get(edge.to)?.p99 ?? 0, ...scales.p99) };
      }
      if (by === "rate") {
        return { heat: logAmount(edge.rate, ...scales.rate) };
      }
      return state === "slow" ? "slow" : { color: "gray", part: "edge" };
    },
    [byId, scales],
  );

  const size = useMemo(() => mapSize(nodes), [nodes]);
  const selectedNode = selectedId ? byId.get(selectedId) : undefined;
  const view = useGraphView(size, width, {
    pad: MAP_PAD,
    maxScale: MAX_SCALE,
    focus: selectedNode && nodeBox(selectedNode),
  });

  const edgeName = (edge: ServiceMapEdge) =>
    `${byId.get(edge.from)?.label ?? edge.from} to ${byId.get(edge.to)?.label ?? edge.to}`;

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<ServiceMapDatum>> => {
      // Lines are drawn at the zoom's size; the cards scale exactly.
      const k = graphZoom(frame);
      const marks: Array<ChartMark<ServiceMapDatum>> = [];
      for (const edge of shownEdges) {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to) {
          continue;
        }
        marks.push({
          kind: "path",
          id: graphEdgeId(edge),
          datum: { kind: "edge", edge },
          points: bendCurve(nodeBox(from), nodeBox(to), "x"),
          curve: "bezier",
          stroke: edgePaint(edge, colorBy),
          lineWidth:
            edgeWidth(edge, widthBy, widthBy === "rate" ? scales.mostRate : scales.mostErrors) * k,
          opacity: 0.8,
          layer: "back",
        });
      }
      for (const node of shownNodes) {
        marks.push({
          kind: "card",
          id: node.id,
          datum: { kind: "node", node },
          ...nodeBox(node),
          fill: "panel",
          stroke: "grid",
          icon: node.icon,
          iconPaint: nodePaint(node, colorBy),
          dot: SERVICE_HEALTH[node.state].paint,
          title: node.label,
          detail: formatRate(node.rate, region),
          detailEnd: `p99 ${formatElapsed(node.p99)}`,
        });
      }
      return marks;
    },
    [shownEdges, shownNodes, byId, colorBy, widthBy, scales, edgePaint, nodePaint, region],
  );

  // The arrow keys walk the calls as well as the services: Right steps onto a service's first
  // call, Up and Down move between its calls, and Right again reaches what it calls.
  const keys: GraphKeys<ServiceMapEdge> = {
    out: (id) =>
      shownEdges
        .filter((edge) => edge.from === id)
        .sort((a, b) => (byId.get(a.to)?.row ?? 0) - (byId.get(b.to)?.row ?? 0)),
    ends: (edge) => edge,
    nodeId: (id) => id,
    edgeId: graphEdgeId,
    nodeStep: (id, direction) => {
      const from = byId.get(id);
      return from ? (neighborFor(shownNodes, from, direction)?.id ?? null) : null;
    },
  };

  const serviceActions = (node: ServiceMapNode, name: string): Array<Action> => [
    ...(actions?.(node) ?? []),
    copyAction("name", name),
    {
      group: "other",
      label: "Show its dependencies only",
      icon: TreeStructureIcon,
      onSelect: () => setOnly(node.id),
    },
  ];
  const chartActions = (): ReadonlyArray<Action> => [
    ...(only
      ? [
          {
            group: "primary" as const,
            label: "Show every service",
            icon: ArrowsCounterClockwiseIcon,
            onSelect: () => setOnly(null),
          },
        ]
      : []),
    colorByAction(colorBy, COLOR_OPTIONS, setColorBy),
    widthBy === "rate"
      ? {
          group: "other",
          label: "Edge width by errors",
          icon: WarningIcon,
          onSelect: () => setWidthBy("errors"),
        }
      : {
          group: "other",
          label: "Edge width by rate",
          icon: LineSegmentsIcon,
          onSelect: () => setWidthBy("rate"),
        },
  ];

  const legend =
    colorBy === "health"
      ? [
          {
            label: "Under 0.5% errors",
            paint: edgePaint({ from: "", to: "", rate: 0, errors: 0 }, "health"),
          },
          { label: "Under 2%", paint: "slow" as const },
          { label: "2% or more", paint: "error" as const },
        ]
      : [
          { label: colorBy === "latency" ? "Fast" : "Quiet", paint: { heat: 0.15 } },
          { label: colorBy === "latency" ? "Slow" : "Busy", paint: { heat: 1 } },
          { label: "2% errors or more", paint: "error" as const },
        ];

  const busiest = [...nodes].sort((a, b) => b.rate - a.rate)[0];
  const slowest = [...nodes].sort((a, b) => b.p99 - a.p99)[0];
  const failing = nodes.filter((each) => each.state === "failing").map((each) => each.label);
  const summary = [
    `${nodes.length} services and ${edges.length} calls.`,
    busiest ? `${busiest.label} is busiest at ${formatRate(busiest.rate, region)}.` : "",
    slowest ? `${slowest.label} is slowest, p99 ${formatElapsed(slowest.p99)}.` : "",
    failing.length > 0 ? `Failing: ${failing.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <Group justify="space-between" wrap="wrap" gap="xs">
        <ChartLegend
          align="start"
          items={legend.map((item) => ({
            id: item.label,
            label: item.label,
            color: paintCss(item.paint),
          }))}
        />
        {only ? (
          <Anchor component="button" fz="xs" onClick={() => setOnly(null)}>
            Show every service
          </Anchor>
        ) : null}
      </Group>
      <div ref={box}>
        {width > 0 ? (
          <Chart<ServiceMapDatum>
            {...view}
            label={label}
            summary={summary}
            width={width}
            layout={layout}
            detail={(shownView) => graphZoomStep(shownView, width)}
            describe={(thing) =>
              thing.kind === "node"
                ? describeNode(thing.node, region)
                : `${edgeName(thing.edge)}, ${formatRate(thing.edge.rate, region)}, ${formatPercent(thing.edge.errors, region, { fine: true })} errors`
            }
            tooltip={(thing) =>
              thing.kind === "edge"
                ? {
                    label: edgeName(thing.edge),
                    items: [
                      { id: "rate", label: "Calls", value: formatRate(thing.edge.rate, region) },
                      {
                        id: "errors",
                        label: "Errors",
                        value: formatPercent(thing.edge.errors, region, { fine: true }),
                        color: paintCss(edgePaint(thing.edge, "health")),
                      },
                    ],
                  }
                : null
            }
            actions={(thing) => {
              if (thing.kind === "node") {
                return serviceActions(thing.node, thing.node.label);
              }
              const target = byId.get(thing.edge.to);
              return target ? serviceActions(target, edgeName(thing.edge)) : [];
            }}
            chartActions={chartActions}
            related={(thing) =>
              thing.kind === "node" ? neighborsOf(thing.node.id, shownEdges) : []
            }
            link={(thing) =>
              thing.kind === "node"
                ? {
                    kind: "node",
                    id: thing.node.id,
                    label: thing.node.label,
                    service: thing.node.id,
                  }
                : {
                    kind: "node",
                    id: graphEdgeId(thing.edge),
                    label: edgeName(thing.edge),
                    service: thing.edge.to,
                  }
            }
            selected={selectedId}
            onSelect={(thing) => {
              if (thing?.kind === "edge") {
                select(byId.get(thing.edge.to) ?? null);
              } else {
                select(thing?.node ?? null);
              }
            }}
            onActivate={(thing, chart) => {
              // Zooming to a service, or to a call's target, shows it with what it calls and what calls it.
              const target = thing.kind === "node" ? thing.node.id : thing.edge.to;
              chart.zoomTo(
                neighborBox(target, shownEdges, (id) => {
                  const node = byId.get(id);
                  return node && nodeBox(node);
                }),
              );
            }}
            navigate={(thing, direction) =>
              graphStep(
                keys,
                thing.kind === "node" ? { node: thing.node.id } : { edge: thing.edge },
                direction,
              )
            }
          />
        ) : (
          <div style={{ height: view.height }} />
        )}
      </div>
      {selectedNode ? (
        <NodeDetail
          node={selectedNode}
          edges={edges}
          byId={byId}
          color={color}
          edgePaint={edgePaint}
          region={region}
        />
      ) : null}
    </ChartCardOrBare>
  );
}

const TONE: Record<ServiceMapNode["state"], BadgeTone> = {
  ok: "positive",
  slow: "warning",
  failing: "danger",
  idle: "neutral",
};

/** The selected service: what it is and how it's doing, then who calls it and what it calls. */
function NodeDetail({
  node,
  edges,
  byId,
  color,
  edgePaint,
  region,
}: {
  node: ServiceMapNode;
  edges: ReadonlyArray<ServiceMapEdge>;
  byId: ReadonlyMap<string, ServiceMapNode>;
  color: ChartCardMark["color"];
  edgePaint: (edge: ServiceMapEdge, by: ServiceMapColorBy) => ChartPaint;
  region: Clock["region"];
}): ReactElement {
  const calls = (direction: "in" | "out") =>
    edges
      .filter((edge) => (direction === "in" ? edge.to : edge.from) === node.id)
      .map((edge) => ({ edge, other: byId.get(direction === "in" ? edge.from : edge.to) }));
  const errors = edges
    .filter((edge) => edge.to === node.id)
    .reduce((worst, edge) => Math.max(worst, edge.errors), 0);
  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
      <Card>
        <Stack gap="xs">
          <Group gap={8} wrap="nowrap">
            <Mark
              color={node.state === "failing" ? "red" : node.state === "slow" ? "yellow" : color}
              icon={node.icon}
              size="sm"
            />
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Text fz="sm" fw={600}>
                {node.label}
              </Text>
              <Text fz="xs" c="dimmed">
                {node.kind}
              </Text>
            </Stack>
          </Group>
          <Group gap={6}>
            <Badge size="xs" tone={TONE[node.state]}>
              {SERVICE_HEALTH[node.state].label}
            </Badge>
            <Badge size="xs">{formatRate(node.rate, region)}</Badge>
            <Badge size="xs">p99 {formatElapsed(node.p99)}</Badge>
            <Badge size="xs">{formatPercent(errors, region)} errors</Badge>
          </Group>
        </Stack>
      </Card>
      {(["in", "out"] as const).map((direction) => (
        <Card key={direction}>
          <Stack gap={6}>
            <Text fz="xs" fw={600} c="dimmed">
              {direction === "in" ? "Called by" : "Calls"}
            </Text>
            {calls(direction).length === 0 ? (
              <EmptyNote flush icon={direction === "in" ? ArrowLineRightIcon : ArrowLineLeftIcon}>
                {direction === "in" ? "No service calls it." : "It calls no other service."}
              </EmptyNote>
            ) : (
              calls(direction).map(({ edge, other }) => (
                <Group key={graphEdgeId(edge)} gap={8} wrap="nowrap" justify="space-between">
                  <Group gap={6} wrap="nowrap">
                    <span
                      style={{
                        width: 14,
                        height: 3,
                        borderRadius: "var(--mantine-radius-xl)",
                        cornerShape: "round",
                        background: paintCss(edgePaint(edge, "health")),
                        flex: "none",
                      }}
                    />
                    <Text fz="xs">{other?.label}</Text>
                  </Group>
                  <Group gap={8} wrap="nowrap">
                    <CallState edge={edge} paint={edgePaint(edge, "health")} region={region} />
                    <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
                      {formatRate(edge.rate, region)}
                    </Text>
                  </Group>
                </Group>
              ))
            )}
          </Stack>
        </Card>
      ))}
    </SimpleGrid>
  );
}

/** A call's errors, in words beside a mark, when it has enough to color it: never by color alone. */
function CallState({
  edge,
  paint,
  region,
}: {
  edge: ServiceMapEdge;
  paint: ChartPaint;
  region: Clock["region"];
}): ReactElement | null {
  const state = edgeState(edge.errors);
  if (state === "ok" || state === "idle") {
    return null;
  }
  const StateIcon = state === "failing" ? WarningOctagonIcon : WarningIcon;
  return (
    <Group gap={4} wrap="nowrap">
      <StateIcon size={12} color={paintCss(paint)} aria-hidden />
      <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
        {formatPercent(edge.errors, region)} errors
      </Text>
    </Group>
  );
}
