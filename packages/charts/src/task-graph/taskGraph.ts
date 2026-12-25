import { graphEdgeId, graphReach } from "../graph/graph.ts";
import { valueExtent } from "../internal/scale.ts";

/** Where a task stands: done, broken, under way, waiting on someone, or not started. */
export type TaskGraphState = "passed" | "failed" | "running" | "waiting" | "queued";

/** A task: a pipeline's job, a coordinator's worker. */
export interface TaskGraphNode {
  readonly id: string;
  readonly label: string;
  /** A second fact after its time: the runner, "coordinator". */
  readonly sub?: string | undefined;
  readonly state: TaskGraphState;
  /** How long it took, or has taken; 0 when it hasn't started. */
  readonly ms: number;
}

/** `to` waits on `from`. */
export interface TaskGraphEdge {
  readonly from: string;
  readonly to: string;
}

/** Which way the layers run: left to right, or top to bottom. */
export type TaskGraphDirection = "right" | "down";

/** A node's box, in the graph's own pixels at a scale of 1. */
export interface TaskGraphPlaced {
  readonly node: TaskGraphNode;
  readonly layer: number;
  readonly x: number;
  readonly y: number;
}

/** A laid out graph: each node's box, and the size of the whole. */
export interface TaskGraphLayout {
  readonly placed: ReadonlyArray<TaskGraphPlaced>;
  readonly byId: ReadonlyMap<string, TaskGraphPlaced>;
  readonly width: number;
  readonly height: number;
  readonly layers: number;
}

/** A node's size and the gaps between nodes, from the chart's row and tick-gap tokens. */
export const TASK_SIZE = { w: 90 * 1.8, h: 24 * 1.9, gapX: 90 * 0.55, gapY: 24 * 0.6 } as const;

/**
 * Layers by longest path from a node with no needs, each layer ordered by the mean place of its
 * parents, so edges cross as little as a hand layout manages without a graph package.
 */
export function layoutTaskGraph(
  nodes: ReadonlyArray<TaskGraphNode>,
  edges: ReadonlyArray<TaskGraphEdge>,
  direction: TaskGraphDirection,
  size: typeof TASK_SIZE = TASK_SIZE,
): TaskGraphLayout {
  const parents = new Map<string, Array<string>>(nodes.map((node) => [node.id, []]));
  for (const edge of edges) {
    parents.get(edge.to)?.push(edge.from);
  }
  const layerOf = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (id: string): number => {
    const known = layerOf.get(id);
    if (known !== undefined) {
      return known;
    }
    // An edge back to a node still being placed would loop; it's left out of the layering.
    visiting.add(id);
    const above = (parents.get(id) ?? []).filter((parent) => !visiting.has(parent)).map(visit);
    visiting.delete(id);
    const layer = Math.max(-1, valueExtent(above)[1]) + 1;
    layerOf.set(id, layer);
    return layer;
  };
  nodes.forEach((node) => visit(node.id));
  const layers: Array<Array<TaskGraphNode>> = [];
  for (const node of nodes) {
    (layers[layerOf.get(node.id) ?? 0] ??= []).push(node);
  }
  const order = new Map<string, number>();
  for (const layer of layers) {
    const center = (node: TaskGraphNode) => {
      const places = (parents.get(node.id) ?? []).map((id) => order.get(id) ?? 0);
      return places.length === 0
        ? 0
        : places.reduce((sum, place) => sum + place, 0) / places.length;
    };
    layer.sort((a, b) => center(a) - center(b));
    const offset = (layer.length - 1) / 2;
    layer.forEach((node, index) => order.set(node.id, index - offset));
  }
  const widest = Math.max(0, valueExtent(layers, (layer) => layer.length)[1]);
  const placed: Array<TaskGraphPlaced> = [];
  layers.forEach((layer, depth) =>
    layer.forEach((node) => {
      const across = (order.get(node.id) ?? 0) + (widest - 1) / 2;
      placed.push(
        direction === "right"
          ? {
              node,
              layer: depth,
              x: depth * (size.w + size.gapX),
              y: across * (size.h + size.gapY),
            }
          : {
              node,
              layer: depth,
              x: across * (size.w + size.gapX / 3),
              y: depth * (size.h + size.gapY * 3),
            },
      );
    }),
  );
  return {
    placed,
    byId: new Map(placed.map((each) => [each.node.id, each])),
    width: Math.max(0, valueExtent(placed, (each) => each.x)[1]) + size.w,
    height: Math.max(0, valueExtent(placed, (each) => each.y)[1]) + size.h,
    layers: layers.length,
  };
}

/** A chain of nodes through the graph. */
export interface TaskGraphChain {
  readonly ids: ReadonlySet<string>;
  /** Its total time, in milliseconds. */
  readonly ms: number;
}

/**
 * The longest chain by time, from a first node to a last, through nodes that didn't fail: what the
 * whole graph waited on.
 */
export function longestChain(
  nodes: ReadonlyArray<TaskGraphNode>,
  edges: ReadonlyArray<TaskGraphEdge>,
): TaskGraphChain {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const best = new Map<string, { total: number; via: string | null }>();
  const total = (id: string): number => {
    const known = best.get(id);
    if (known) {
      return known.total;
    }
    best.set(id, { total: byId.get(id)?.ms ?? 0, via: null });
    let via: string | null = null;
    let longest = 0;
    for (const edge of edges) {
      if (edge.to === id && byId.get(edge.from)?.state !== "failed") {
        const length = total(edge.from);
        if (length > longest) {
          longest = length;
          via = edge.from;
        }
      }
    }
    const result = longest + (byId.get(id)?.ms ?? 0);
    best.set(id, { total: result, via });
    return result;
  };
  let end = nodes[0]?.id ?? "";
  for (const node of nodes) {
    if (total(node.id) > total(end)) {
      end = node.id;
    }
  }
  const ids = new Set<string>();
  for (let id: string | null = end; id && !ids.has(id); id = best.get(id)?.via ?? null) {
    ids.add(id);
  }
  return { ids, ms: end ? total(end) : 0 };
}

/** What lights with a node: everything it waits on and unblocks, and the edges between them. */
export function relatedTo(id: string, edges: ReadonlyArray<TaskGraphEdge>): Array<string> {
  const nodes = new Set([...graphReach(id, edges, "up"), ...graphReach(id, edges, "down")]);
  return [
    ...nodes,
    ...edges.flatMap((edge) =>
      nodes.has(edge.from) && nodes.has(edge.to) ? [graphEdgeId(edge)] : [],
    ),
  ];
}

/**
 * The node the arrow keys move to: along an edge in the direction of the layers, or across a
 * layer. With `shown`, only the nodes a filter keeps, so the keys never land on a faded one.
 */
export function nextTask(
  layout: TaskGraphLayout,
  edges: ReadonlyArray<TaskGraphEdge>,
  from: string,
  key: "left" | "right" | "up" | "down",
  direction: TaskGraphDirection,
  shown: ReadonlySet<string> | null = null,
): string | null {
  const kept = (id: string) => shown === null || shown.has(id);
  // Along the layers follows an edge; across them moves within the layer.
  const forward = direction === "right" ? "right" : "down";
  const back = direction === "right" ? "left" : "up";
  if (key === forward || key === back) {
    const edge = edges.find((each) =>
      key === forward ? each.from === from && kept(each.to) : each.to === from && kept(each.from),
    );
    return edge ? (key === forward ? edge.to : edge.from) : null;
  }
  const at = layout.byId.get(from);
  if (!at) {
    return null;
  }
  const step = key === "down" || key === "right" ? 1 : -1;
  const layer = layout.placed
    .filter((each) => each.layer === at.layer && (each.node.id === from || kept(each.node.id)))
    .sort((a, b) => (direction === "right" ? a.y - b.y : a.x - b.x));
  return layer[layer.findIndex((each) => each.node.id === from) + step]?.node.id ?? null;
}
