import { markId } from "../../core/internal/markId.ts";
import type { ChartPaint } from "../../core/paint.ts";
import type { ChartPoint } from "../../internal/curve.ts";

/** A node in one stage: a harness, a project, an outcome. */
export interface SankeyNode {
  readonly id: string;
  readonly label: string;
  readonly color: ChartPaint;
}

/** A stage: its heading, and its nodes in their default order. */
export interface SankeyStage {
  readonly label: string;
  readonly nodes: ReadonlyArray<SankeyNode>;
}

/** An amount that runs through one node in each stage, in order. */
export interface SankeyPath {
  readonly steps: ReadonlyArray<string>;
  readonly value: number;
}

/** What a band takes its color from: the node it leaves, or the outcome its flows end in. */
export type SankeyColorBy = "source" | "outcome";

/** A node, or the band between two nodes: what's hovered, selected, shown alone, or hidden. */
export type SankeyFocus =
  | { readonly kind: "node"; readonly id: string }
  | { readonly kind: "link"; readonly from: string; readonly to: string };

/** The flows a sankey leaves out: everything not through `only`, and everything through `hidden`. */
export interface SankeyFilter {
  readonly only: SankeyFocus | null;
  readonly hidden: ReadonlyArray<SankeyFocus>;
}

/** A node where the layout put it: its stage's column, its total, and its top and height. */
export interface SankeyPlacedNode extends SankeyNode {
  readonly column: number;
  readonly value: number;
  readonly y: number;
  readonly height: number;
}

/** A band where the layout put it, between two placed nodes. */
export interface SankeyPlacedLink {
  readonly from: SankeyPlacedNode;
  readonly to: SankeyPlacedNode;
  /** The node whose color the band takes. */
  readonly tone: SankeyPlacedNode;
  readonly value: number;
  /** Where it leaves its source and reaches its target, from their tops. */
  readonly y0: number;
  readonly y1: number;
}

export interface SankeyLayout {
  readonly columns: ReadonlyArray<ReadonlyArray<SankeyPlacedNode>>;
  /** The height the nodes take: the height asked for, or more when a column's labels need it. */
  readonly height: number;
  readonly links: ReadonlyArray<SankeyPlacedLink>;
  /** Pixels per unit of value. */
  readonly scale: number;
  /** Each column's left edge. */
  readonly columnX: ReadonlyArray<number>;
}

/** How wide a node draws. */
export const SANKEY_NODE_WIDTH = 12;
const GAP = 12;
/** The least room a node takes, so its two lines of label fit beside it. */
export const SANKEY_MIN_SLOT = 28;

/** A band's key: its ends and the node it takes its color from, whatever their ids hold. */
export function linkKey(from: string, to: string, tone: string): string {
  return markId(from, to, tone);
}

/** A band's ends and the node it takes its color from, with the amount along it. */
export interface SankeyBandTotal {
  readonly from: string;
  readonly to: string;
  readonly tone: string;
  readonly value: number;
}

/** Each node's total by its id, and each band's by `linkKey`, kept apart so no id meets a key. */
export interface SankeyTotals {
  readonly nodes: ReadonlyMap<string, number>;
  readonly links: ReadonlyMap<string, SankeyBandTotal>;
}

/** Whether a path runs through a node or along a band. */
export function runsThrough(path: SankeyPath, focus: SankeyFocus): boolean {
  if (focus.kind === "node") {
    return path.steps.includes(focus.id);
  }
  const index = path.steps.indexOf(focus.from);
  return index >= 0 && path.steps[index + 1] === focus.to;
}

/** The paths a filter keeps. */
export function filterPaths(
  paths: ReadonlyArray<SankeyPath>,
  filter: SankeyFilter,
): ReadonlyArray<SankeyPath> {
  return paths.filter(
    (path) =>
      (!filter.only || runsThrough(path, filter.only)) &&
      !filter.hidden.some((focus) => runsThrough(path, focus)),
  );
}

/** Adds up each node's total, and each band's. */
function totals(paths: ReadonlyArray<SankeyPath>, colorBy: SankeyColorBy): SankeyTotals {
  const nodes = new Map<string, number>();
  const links = new Map<string, SankeyBandTotal>();
  for (const path of paths) {
    const outcome = path.steps.at(-1) ?? "";
    path.steps.forEach((step, index) => {
      nodes.set(step, (nodes.get(step) ?? 0) + path.value);
      const next = path.steps[index + 1];
      if (next !== undefined) {
        const tone = colorBy === "source" ? step : outcome;
        const key = linkKey(step, next, tone);
        const value = (links.get(key)?.value ?? 0) + path.value;
        links.set(key, { from: step, to: next, tone, value });
      }
    });
  }
  return { nodes, links };
}

/** How much of each node and band runs through `focus`, so a flow lights end to end. */
export function litAmounts(
  paths: ReadonlyArray<SankeyPath>,
  focus: SankeyFocus,
  colorBy: SankeyColorBy,
): SankeyTotals {
  return totals(
    paths.filter((path) => runsThrough(path, focus)),
    colorBy,
  );
}

/**
 * Places nodes in columns and bands between them, in pixels: each node as tall as its share, and
 * at least tall enough for its label; each column after the first ordered by the average height
 * of what flows in, so bands cross less; and each node's bands stacked in the order of the nodes
 * at their other ends.
 */
export function layoutSankey(
  stages: ReadonlyArray<SankeyStage>,
  paths: ReadonlyArray<SankeyPath>,
  width: number,
  height: number,
  colorBy: SankeyColorBy,
): SankeyLayout {
  const sums = totals(paths, colorBy);
  const pairs = totals(paths, "source").links;
  const grand = paths.reduce((sum, path) => sum + path.value, 0);
  const columnX = stages.map(
    (_, index) => (index * (width - SANKEY_NODE_WIDTH)) / Math.max(1, stages.length - 1),
  );
  const shown = stages.map((stage) =>
    stage.nodes.filter((node) => (sums.nodes.get(node.id) ?? 0) > 0),
  );
  const busiest = shown.reduce((most, column) => Math.max(most, column.length), 1);
  // A column of more nodes than the height holds at their least room grows the plot instead of
  // running past its bottom.
  const tall = Math.max(height, busiest * SANKEY_MIN_SLOT + GAP * (busiest - 1));
  const room = tall - GAP * (busiest - 1);
  // Small nodes still take room for their label, so shrink the scale until every column fits.
  let scale = room / Math.max(1, grand);
  for (let pass = 0; pass < 4; pass += 1) {
    const tallest = shown.reduce(
      (most, column) =>
        Math.max(
          most,
          column.reduce(
            (sum, node) => sum + Math.max(SANKEY_MIN_SLOT, (sums.nodes.get(node.id) ?? 0) * scale),
            0,
          ) +
            GAP * (column.length - 1),
        ),
      0,
    );
    scale *= Math.min(1, room / Math.max(1, tallest - GAP * (busiest - 1)));
  }
  const placed = new Map<string, SankeyPlacedNode>();
  const columns: Array<Array<SankeyPlacedNode>> = [];
  shown.forEach((column, c) => {
    const previous = columns[c - 1] ?? [];
    const center = (id: string) => {
      let weight = 0;
      let sum = 0;
      for (const source of previous) {
        const value = pairs.get(linkKey(source.id, id, source.id))?.value ?? 0;
        weight += value;
        sum += value * (source.y + source.height / 2);
      }
      return weight > 0 ? sum / weight : 0;
    };
    const ordered = c === 0 ? column : [...column].sort((a, b) => center(a.id) - center(b.id));
    const used =
      ordered.reduce(
        (sum, node) => sum + Math.max(SANKEY_MIN_SLOT, (sums.nodes.get(node.id) ?? 0) * scale),
        0,
      ) +
      GAP * (ordered.length - 1);
    let y = Math.max(0, (tall - used) / 2);
    const nodes = ordered.map((node): SankeyPlacedNode => {
      const value = sums.nodes.get(node.id) ?? 0;
      const placedNode = { ...node, column: c, value, y, height: Math.max(2, value * scale) };
      y += Math.max(SANKEY_MIN_SLOT, placedNode.height) + GAP;
      placed.set(node.id, placedNode);
      return placedNode;
    });
    columns.push(nodes);
  });
  const found: Array<Omit<SankeyPlacedLink, "y0" | "y1">> = [];
  for (const band of sums.links.values()) {
    const from = placed.get(band.from);
    const to = placed.get(band.to);
    const tone = placed.get(band.tone);
    const value = band.value;
    if (from && to && tone && value > 0) {
      found.push({ from, to, tone, value });
    }
  }
  // Stack each node's bands in the order of the nodes at their other ends, then by color.
  const y0 = new Map<(typeof found)[number], number>();
  const y1 = new Map<(typeof found)[number], number>();
  for (const node of placed.values()) {
    let out = node.y;
    for (const link of found
      .filter((each) => each.from === node)
      .sort((p, q) => p.to.y - q.to.y || p.tone.y - q.tone.y)) {
      y0.set(link, out);
      out += link.value * scale;
    }
    let into = node.y;
    for (const link of found
      .filter((each) => each.to === node)
      .sort((p, q) => p.from.y - q.from.y || p.tone.y - q.tone.y)) {
      y1.set(link, into);
      into += link.value * scale;
    }
  }
  const links = found.map((link) => ({ ...link, y0: y0.get(link) ?? 0, y1: y1.get(link) ?? 0 }));
  return { columns, height: tall, links, scale, columnX };
}

/** A band's top and bottom edges, as points left to right. */
export interface SankeyBandEdges {
  readonly top: Array<ChartPoint>;
  readonly bottom: Array<ChartPoint>;
}

/**
 * A band's edges as points: its top from (x0, y0) to (x1, y1), easing out of one node and into the
 * next, and its bottom `thickness` below, for a path closed along the bottom.
 */
export function bandEdges(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  thickness: number,
  steps = 24,
): SankeyBandEdges {
  const top: Array<ChartPoint> = [];
  const bottom: Array<ChartPoint> = [];
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    // A cubic with both handles halfway across, at the height of the end they belong to.
    const x = (1 - t) ** 3 * x0 + (3 * (1 - t) * t * (x0 + x1)) / 2 + t ** 3 * x1;
    const y = y0 + (y1 - y0) * t * t * (3 - 2 * t);
    top.push([x, y]);
    bottom.push([x, y + thickness]);
  }
  return { top, bottom };
}
