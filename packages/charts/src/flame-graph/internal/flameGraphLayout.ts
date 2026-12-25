import type { ChartRect } from "../../core/scene.ts";
import { FRAME_GAP, FRAME_ROW, frameBars } from "../../flame-chart/internal/frameBars.ts";
import { ALL_STACKS } from "../../flame-chart/profile.ts";
import type { FlameNode, FramePaint } from "../../flame-chart/profile.ts";
import { valueExtent } from "../../internal/scale.ts";

/** How siblings are ordered along a row: by name, so two runs line up, or widest first. */
export type FlameSort = "name" | "weight";

/** A node's place along its row, as shares of the width from 0 to 1. */
export interface FlameGraphPlacedNode {
  readonly node: FlameNode;
  readonly x0: number;
  readonly x1: number;
}

/**
 * Where each node sits, by depth then from the left: `focus` and its callers across the whole
 * width, and everything under `focus` as wide as its share of its time. Nodes beside the focus
 * are left out.
 */
export function placeNodes(focus: FlameNode, sort: FlameSort): Array<FlameGraphPlacedNode> {
  const placed: Array<FlameGraphPlacedNode> = [];
  for (let at: FlameNode | null = focus; at; at = at.parent) {
    placed.push({ node: at, x0: 0, x1: 1 });
  }
  const place = (parent: FlameNode, x0: number, scale: number) => {
    const kids = [...parent.children].sort(
      sort === "name" ? (a, b) => a.fn.localeCompare(b.fn) : (a, b) => b.total - a.total,
    );
    let x = x0;
    for (const kid of kids) {
      const w = kid.total * scale;
      placed.push({ node: kid, x0: x, x1: x + w });
      place(kid, x, scale);
      x += w;
    }
  };
  place(focus, 0, 1 / Math.max(Number.EPSILON, focus.total));
  return placed.sort((a, b) => a.node.depth - b.node.depth || a.x0 - b.x0);
}

/** How many rows a tree takes. */
export function treeDepth(root: FlameNode): number {
  return 1 + Math.max(0, valueExtent(root.children, treeDepth)[1]);
}

/** Whether `node` sits somewhere under `ancestor`. */
export function isUnder(node: FlameNode, ancestor: FlameNode): boolean {
  for (let at = node.parent; at; at = at.parent) {
    if (at === ancestor) {
      return true;
    }
  }
  return false;
}

/** A node's name on its bar: the merged root stands for every stack. */
export function nodeName(node: FlameNode): string {
  return node.fn === ALL_STACKS && node.parent === null ? "Every stack" : node.fn;
}

export interface FlameGraphLayout {
  readonly placed: ReadonlyArray<FlameGraphPlacedNode>;
  readonly root: FlameNode;
  readonly focus: FlameNode;
  /** "down" puts the root on top; "up" puts it at the bottom. */
  readonly direction: "down" | "up";
  /** Leaves the root's row out, for a graph drawn right under another with the same root. */
  readonly hideRoot: boolean;
  /** The plot's width in pixels: bars under one merge with neighbors of the same paint. */
  readonly width: number;
  readonly paint: (node: FlameNode) => FramePaint;
}

/** How faint the focus' callers are, drawn full width above what's zoomed into. */
const CALLER_OPACITY = 0.55;

/** The height in pixels of a tree's rows. */
export function flameGraphHeight(root: FlameNode, hideRoot: boolean): number {
  return (treeDepth(root) - (hideRoot ? 1 : 0)) * FRAME_ROW;
}

/**
 * The flame graph's marks: x as a share of the width, y in pixels from the top, with the bars
 * under a pixel merged (`frameBars`).
 */
export function flameGraphMarks(layout: FlameGraphLayout): Array<ChartRect<FlameNode>> {
  const { root, focus, direction, hideRoot } = layout;
  const skip = hideRoot ? 1 : 0;
  const height = flameGraphHeight(root, hideRoot);
  const rowY = (depth: number) =>
    (direction === "down" ? (depth - skip) * FRAME_ROW : height - (depth - skip + 1) * FRAME_ROW) +
    FRAME_GAP;
  return frameBars(
    layout.placed.flatMap(({ node, x0, x1 }) =>
      hideRoot && node === root
        ? []
        : [
            {
              id: node.id,
              datum: node,
              from: x0,
              to: x1,
              y: rowY(node.depth),
              name: nodeName(node),
              paint: layout.paint(node),
              opacity:
                focus !== root && node !== focus && !isUnder(node, focus) ? CALLER_OPACITY : 1,
            },
          ],
    ),
    1 / Math.max(1, layout.width),
  );
}

/** The node the arrow keys move to: callers and callees along the stack, neighbors along a row. */
export function stepNode(
  placed: ReadonlyArray<FlameGraphPlacedNode>,
  from: FlameNode,
  direction: "left" | "right" | "up" | "down",
  layout: {
    readonly direction: "down" | "up";
    readonly root: FlameNode;
    readonly hideRoot: boolean;
  },
): FlameNode | null {
  const towardRoot = layout.direction === "down" ? "up" : "down";
  if (direction === towardRoot) {
    const parent = from.parent;
    return parent && !(layout.hideRoot && parent === layout.root) ? parent : null;
  }
  if (direction === "up" || direction === "down") {
    return placed.find((each) => each.node.parent === from && each.x1 > each.x0)?.node ?? null;
  }
  const row = placed.filter((each) => each.node.depth === from.depth);
  const at = row.findIndex((each) => each.node === from);
  return row[at + (direction === "left" ? -1 : 1)]?.node ?? null;
}
