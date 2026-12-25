import { useState } from "react";

import type { ChartAxis } from "../core/Chart.tsx";
import { markId } from "../core/internal/markId.ts";
import type { ChartDirection } from "../core/internal/sceneIndex.ts";
import type { ChartView } from "../core/internal/transform.ts";
import type { ChartBox } from "../core/scene.ts";
import type { ChartPoint } from "../internal/curve.ts";
import { valueExtent } from "../internal/scale.ts";

// What every chart of nodes and the edges between them shares: fitting the graph to its box,
// keeping a zoom until the box changes, the curves its edges follow, walking its edges, and where
// the arrow keys go. ServiceMap and TaskGraph draw on it, Sankey moves its keys with it, and
// Treemap keeps its zoom with it.

/** A graph's size in its own pixels, at a scale of 1. */
export interface GraphSize {
  readonly width: number;
  readonly height: number;
}

/**
 * The smallest scale a graph opens at, where its cards still read well. A graph wider or taller
 * than its box at this scale pans instead of shrinking.
 */
export const GRAPH_MIN_SCALE = 0.75;

/** How a graph fits its box. */
export interface GraphFitRules {
  /** Room around the graph inside its box, in pixels. */
  readonly pad?: number | undefined;
  /** The tallest the box grows, in pixels; as tall as the graph at its scale otherwise. */
  readonly tallest?: number | undefined;
}

/** A graph fitted to its box. */
export interface GraphFit {
  /** The scale it opens at: its own size, or smaller to fit, but never below `GRAPH_MIN_SCALE`. */
  readonly scale: number;
  /** The box's height in pixels: the graph's at that scale, up to the tallest. */
  readonly height: number;
  /** The scale that shows all of it, the furthest it zooms out. */
  readonly all: number;
}

/** How a graph of `size` fits a box `width` wide. */
export function fitGraph(size: GraphSize, width: number, rules: GraphFitRules = {}): GraphFit {
  const pad = rules.pad ?? 0;
  const tallest = rules.tallest ?? Infinity;
  const across = (width - pad * 2) / size.width;
  const scale = Math.max(GRAPH_MIN_SCALE, Math.min(1, across, (tallest - pad * 2) / size.height));
  const height = Math.min(tallest, size.height * scale + pad * 2);
  return { scale, height, all: Math.min(scale, across, (height - pad * 2) / size.height) };
}

/**
 * Where a graph `length` pixels long starts in a box `box` pixels long: centered when it fits, and
 * otherwise `pad` in from the box's start, or with `focus` (the middle of what to frame, in pixels
 * from the graph's start) as near the box's middle as the graph's ends allow.
 */
function graphOffset(box: number, length: number, pad: number, focus?: number): number {
  const centered = (box - length) / 2;
  if (centered >= pad) {
    return centered;
  }
  return focus === undefined ? pad : Math.min(pad, Math.max(box - pad - length, box / 2 - focus));
}

/**
 * The view of a box `width` by `height` showing a graph at `scale`: centered on each axis it fits,
 * and on one it overflows, framed on `focus` (the selected node's box) when there is one, from the
 * graph's start, where its first column is, otherwise.
 */
export function graphView(
  size: GraphSize,
  width: number,
  height: number,
  scale: number,
  pad = 0,
  focus?: ChartBox,
): ChartView {
  const left = graphOffset(
    width,
    size.width * scale,
    pad,
    focus && (focus.x + focus.w / 2) * scale,
  );
  const top = graphOffset(
    height,
    size.height * scale,
    pad,
    focus && (focus.y + focus.h / 2) * scale,
  );
  return {
    x: [-left / scale, (width - left) / scale],
    y: [-top / scale, (height - top) / scale],
  };
}

/**
 * `view` with one scale on both axes, the one that shows all of it, about its middle: what a zoom
 * to a mark asks for in a graph, so a card never stretches.
 */
export function equalView(view: ChartView, width: number, height: number): ChartView {
  const spanX = view.x[1] - view.x[0];
  const spanY = view.y[1] - view.y[0];
  const scale = Math.min(width / spanX, height / spanY);
  const cx = (view.x[0] + view.x[1]) / 2;
  const cy = (view.y[0] + view.y[1]) / 2;
  const halfX = width / scale / 2;
  const halfY = height / scale / 2;
  return { x: [cx - halfX, cx + halfX], y: [cy - halfY, cy + halfY] };
}

/**
 * A view someone zoomed or panned to, kept until `basis` changes (a new width, a new layout), when
 * it goes back to `fit`.
 */
export function useKeptView(
  fit: ChartView,
  basis: unknown,
): readonly [ChartView, (view: ChartView) => void] {
  const [kept, setKept] = useState<{ view: ChartView; basis: unknown } | null>(null);
  const view = kept && Object.is(kept.basis, basis) ? kept.view : fit;
  return [view, (next) => setKept({ view: next, basis })] as const;
}

/** A graph's view as `Chart` takes it: its height, both axes, and the view it keeps. */
export interface GraphChartView {
  readonly height: number;
  readonly x: ChartAxis;
  readonly y: ChartAxis & { readonly direction: "down" };
  readonly view: ChartView;
  readonly onViewChange: (view: ChartView) => void;
}

/**
 * A graph of `size` fitted to a box `width` wide, for `Chart`: it opens at its fit, framed on
 * `focus` (the selected node's box) when it overflows, zooms out as far as all of it and in to
 * `maxScale` times its own size, keeps one scale on both axes, and keeps a zoom until the width or
 * `basis` (a new layout) fits it again. `chart.zoomTo` zooms to a node.
 */
export function useGraphView(
  size: GraphSize,
  width: number,
  rules: GraphFitRules & {
    readonly maxScale: number;
    readonly basis?: unknown;
    readonly focus?: ChartBox | undefined;
  },
): GraphChartView {
  const fit = fitGraph(size, Math.max(1, width), rules);
  const all = graphView(size, width, fit.height, fit.all, rules.pad);
  const [view, setView] = useKeptView(
    graphView(size, width, fit.height, fit.scale, rules.pad, rules.focus),
    `${width}|${String(rules.basis ?? "")}`,
  );
  const maxZoom = rules.maxScale / fit.all;
  return {
    height: fit.height,
    x: { domain: all.x, zoom: true, maxZoom },
    y: { domain: all.y, zoom: true, maxZoom, direction: "down" },
    view,
    onViewChange: (next) => setView(equalView(next, width, fit.height)),
  };
}

/** Steps of zoom per doubling at which a graph lays out again, so its lines grow with its cards. */
const ZOOM_STEPS = 8;

/** A view's zoom on a graph shown `width` wide, in steps: a graph's `detail`. */
export function graphZoomStep(view: ChartView, width: number): number {
  return Math.round(Math.log2(width / (view.x[1] - view.x[0])) * ZOOM_STEPS);
}

/** The scale a graph's lines and heads are drawn at for a layout's view, in its zoom's steps. */
export function graphZoom(frame: { readonly width: number; readonly view: ChartView }): number {
  return 2 ** (graphZoomStep(frame.view, frame.width) / ZOOM_STEPS);
}

/** `from` leads to `to`: calls it, or unblocks it. */
export interface GraphEdge {
  readonly from: string;
  readonly to: string;
}

/** An edge's mark id, so lighting a node can light the edges between what it touches. */
export function graphEdgeId(edge: GraphEdge): string {
  return markId("edge", edge.from, edge.to);
}

/**
 * An edge from one card to another along `axis`, for a path mark with `curve: "bezier"`: from the
 * middle of `from`'s far side to the middle of `to`'s near side, bending halfway, its controls
 * level with its ends.
 */
export function bendCurve(
  from: ChartBox,
  to: ChartBox,
  axis: "x" | "y",
): ReadonlyArray<ChartPoint> {
  if (axis === "x") {
    const [x1, y1, x2, y2] = [from.x + from.w, from.y + from.h / 2, to.x, to.y + to.h / 2];
    const bend = (x2 - x1) / 2;
    return [
      [x1, y1],
      [x1 + bend, y1],
      [x2 - bend, y2],
      [x2, y2],
    ];
  }
  const [x1, y1, x2, y2] = [from.x + from.w / 2, from.y + from.h, to.x + to.w / 2, to.y];
  const bend = (y2 - y1) / 2;
  return [
    [x1, y1],
    [x1, y1 + bend],
    [x2, y2 - bend],
    [x2, y2],
  ];
}

/** Each node's neighbors along edges one way, built once per list of edges. */
interface GraphLinks {
  readonly up: ReadonlyMap<string, ReadonlyArray<string>>;
  readonly down: ReadonlyMap<string, ReadonlyArray<string>>;
}

const linksOf = new WeakMap<ReadonlyArray<GraphEdge>, GraphLinks>();

function addNeighbor(map: Map<string, Array<string>>, from: string, to: string): void {
  const list = map.get(from);
  if (list) {
    list.push(to);
  } else {
    map.set(from, [to]);
  }
}

function graphLinks(edges: ReadonlyArray<GraphEdge>): GraphLinks {
  let links = linksOf.get(edges);
  if (!links) {
    const up = new Map<string, Array<string>>();
    const down = new Map<string, Array<string>>();
    for (const edge of edges) {
      addNeighbor(down, edge.from, edge.to);
      addNeighbor(up, edge.to, edge.from);
    }
    links = { up, down };
    linksOf.set(edges, links);
  }
  return links;
}

/**
 * Every node reachable from `id` along edges one way, `id` included: what it leads to (`down`) or
 * what leads to it (`up`). The neighbor lists are kept for the same edges, so a hover walks only
 * what it reaches.
 */
export function graphReach(
  id: string,
  edges: ReadonlyArray<GraphEdge>,
  way: "up" | "down",
): Set<string> {
  const next = graphLinks(edges)[way];
  const found = new Set<string>([id]);
  // The set keeps the order nodes were found in, so it's the queue too.
  for (const current of found) {
    for (const to of next.get(current) ?? []) {
      found.add(to);
    }
  }
  return found;
}

/** The box around `boxes`, or undefined when there are none. */
export function boxAround(boxes: ReadonlyArray<ChartBox>): ChartBox | undefined {
  if (boxes.length === 0) {
    return undefined;
  }
  const [x0] = valueExtent(boxes, (box) => box.x);
  const [y0] = valueExtent(boxes, (box) => box.y);
  const [, x1] = valueExtent(boxes, (box) => box.x + box.w);
  const [, y1] = valueExtent(boxes, (box) => box.y + box.h);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * The box around a node and the nodes an edge joins it to, for `chart.zoomTo`: zooming to a node
 * shows it with what it touches.
 */
export function neighborBox(
  id: string,
  edges: ReadonlyArray<GraphEdge>,
  boxOf: (id: string) => ChartBox | undefined,
): ChartBox | undefined {
  const { up, down } = graphLinks(edges);
  return boxAround(
    [id, ...(up.get(id) ?? []), ...(down.get(id) ?? [])].flatMap((each) => boxOf(each) ?? []),
  );
}

/** What the arrow keys need to walk a graph's nodes and its edges. */
export interface GraphKeys<E> {
  /** The edges leaving a node, in the order Up and Down move through them. */
  readonly out: (node: string) => ReadonlyArray<E>;
  /** The nodes an edge joins. */
  readonly ends: (edge: E) => GraphEdge;
  readonly nodeId: (node: string) => string;
  readonly edgeId: (edge: E) => string;
  /** The mark a key moves to from a node when it doesn't step onto an edge: Up, Down, and Left. */
  readonly nodeStep: (node: string, direction: ChartDirection) => string | null;
}

/**
 * Where an arrow key moves in a graph, so every edge can be reached: Right from a node steps onto
 * the first edge leaving it, and Right again onto the node it reaches; Up and Down on an edge move
 * between the edges leaving the same node, and Left goes back to it. Anything else moves between
 * nodes as `keys.nodeStep` says. Null lets the chart move to the nearest mark that way.
 */
export function graphStep<E>(
  keys: GraphKeys<E>,
  at: { readonly node: string } | { readonly edge: E },
  direction: ChartDirection,
): string | null {
  if ("node" in at) {
    const first = direction === "right" ? keys.out(at.node)[0] : undefined;
    return first === undefined ? keys.nodeStep(at.node, direction) : keys.edgeId(first);
  }
  const { from, to } = keys.ends(at.edge);
  if (direction === "right" || direction === "left") {
    return keys.nodeId(direction === "right" ? to : from);
  }
  const siblings = keys.out(from);
  const next = siblings[siblings.indexOf(at.edge) + (direction === "down" ? 1 : -1)];
  return next === undefined ? null : keys.edgeId(next);
}
