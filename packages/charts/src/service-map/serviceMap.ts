import type { Clock } from "@graffiti/shared/time/time.ts";
import type { Icon } from "@phosphor-icons/react";

import { formatCount } from "../core/format.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartBox } from "../core/scene.ts";
import { graphEdgeId } from "../graph/graph.ts";
import { valueExtent } from "../internal/scale.ts";

/** How a service is doing: healthy, degraded, failing, or not reporting. */
export type ServiceHealth = "ok" | "slow" | "failing" | "idle";

/** A service, placed by hand on the map's grid: columns run in the order calls go. */
export interface ServiceMapNode {
  readonly id: string;
  readonly label: string;
  /** What it is, under its name in the detail: "Durable Object", "Sign-in". */
  readonly kind: string;
  readonly icon: Icon;
  readonly column: number;
  /** Its row on the grid; halves sit between rows. */
  readonly row: number;
  /** Calls a second it answers. */
  readonly rate: number;
  /** Its p99 latency in milliseconds. */
  readonly p99: number;
  readonly state: ServiceHealth;
}

/** `from` calls `to`. */
export interface ServiceMapEdge {
  readonly from: string;
  readonly to: string;
  /** Calls a second. */
  readonly rate: number;
  /** The share of calls that failed, from 0 to 1. */
  readonly errors: number;
}

/** What the colors mean: health in the status colors, latency or rate on the heat scale. */
export type ServiceMapColorBy = "health" | "latency" | "rate";
/** What an edge's width means. */
export type ServiceMapWidthBy = "rate" | "errors";

export const SERVICE_HEALTH: Record<
  ServiceHealth,
  { readonly label: string; readonly paint: ChartPaint }
> = {
  ok: { label: "Healthy", paint: "ok" },
  slow: { label: "Degraded", paint: "slow" },
  failing: { label: "Failing", paint: "failing" },
  idle: { label: "No data", paint: "idle" },
};

/** The grid: a column's and a row's pitch, and a card's size, in pixels. */
export const MAP_GRID = { column: 172, row: 76, cardW: 144, cardH: 56 } as const;

/** A service's card on the map. */
export function nodeBox(node: ServiceMapNode): ChartBox {
  return {
    x: node.column * MAP_GRID.column,
    y: node.row * MAP_GRID.row,
    w: MAP_GRID.cardW,
    h: MAP_GRID.cardH,
  };
}

/** The whole map's size at a scale of 1. */
export function mapSize(nodes: ReadonlyArray<ServiceMapNode>) {
  const columns = Math.max(0, valueExtent(nodes, (node) => node.column)[1]);
  const rows = Math.max(0, valueExtent(nodes, (node) => node.row)[1]);
  return {
    width: columns * MAP_GRID.column + MAP_GRID.cardW,
    height: rows * MAP_GRID.row + MAP_GRID.cardH,
  };
}

/** An edge's state, from its share of errors. */
export function edgeState(errors: number): ServiceHealth {
  return errors >= 0.02 ? "failing" : errors >= 0.005 ? "slow" : "ok";
}

/** An edge's width in pixels: square root of its share of the busiest, so a quiet edge still shows. */
export function edgeWidth(edge: ServiceMapEdge, by: ServiceMapWidthBy, most: number): number {
  const value = by === "rate" ? edge.rate : edge.errors;
  return 1.5 + Math.sqrt(most > 0 ? value / most : 0) * 9;
}

/** Where a value sits from 0.05 to 1 on a log scale between the smallest and largest. */
export function logAmount(value: number, low: number, high: number): number {
  const [a, b] = [Math.log(Math.max(1, low)), Math.log(Math.max(1, high))];
  return b <= a ? 1 : Math.max(0.05, Math.min(1, (Math.log(Math.max(1, value)) - a) / (b - a)));
}

/** What lights with a node: what it calls and what calls it, and the edges between. */
export function neighborsOf(id: string, edges: ReadonlyArray<ServiceMapEdge>): Array<string> {
  const touching = edges.filter((edge) => edge.from === id || edge.to === id);
  const nodes = new Set([id, ...touching.flatMap((edge) => [edge.from, edge.to])]);
  return [...nodes, ...touching.map(graphEdgeId)];
}

/** The node an arrow key moves to: up and down in its column, sideways to the nearest row. */
export function neighborFor(
  nodes: ReadonlyArray<ServiceMapNode>,
  current: ServiceMapNode,
  direction: "left" | "right" | "up" | "down",
): ServiceMapNode | undefined {
  if (direction === "up" || direction === "down") {
    const column = nodes
      .filter((node) => node.column === current.column)
      .sort((a, b) => a.row - b.row);
    return column[column.indexOf(current) + (direction === "down" ? 1 : -1)];
  }
  const target = current.column + (direction === "right" ? 1 : -1);
  return nodes
    .filter((node) => node.column === target)
    .sort((a, b) => Math.abs(a.row - current.row) - Math.abs(b.row - current.row))[0];
}

/** Calls a second in the reader's numbers: 4.2/s, 1,820/s, 18.4K/s. */
export function formatRate(rate: number, region: Clock["region"]): string {
  return `${formatCount(rate, region)}/s`;
}
