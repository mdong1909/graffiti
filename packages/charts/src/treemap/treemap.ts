import type { BadgeTone } from "@graffiti/shared/badgeTone.ts";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { ChartView } from "../core/internal/transform.ts";
import type { ChartColor, ChartPaint } from "../core/paint.ts";
import { valueExtent } from "../internal/scale.ts";

/**
 * A tile's fill: a palette color, or a step on a shared scale: `step` from 0 (none) to 5 on the
 * heat tokens, or on `color`'s own scale when two layers need hues of their own (orange for edits,
 * teal for tests); `heat` from 0 to 1, or `diff` from -1 to 1.
 */
export type TreemapColor =
  | ChartColor
  | { readonly step: number; readonly color?: ChartColor | undefined }
  | { readonly diff: number }
  | { readonly heat: number };

/** How many steps `{ step }` has: 0 for none, then five. */
export const TREEMAP_STEPS = 6;

/** Changed, affected (it imports something changed), or a warning (two agents change it). */
export type TreemapOutline = "changed" | "affected" | "warning";

/** Each outline's color and whether it's dashed, shared by the canvas and the outline legend. */
export const TREEMAP_OUTLINES = {
  changed: { paint: { color: "orange" }, dashed: false },
  affected: { paint: { color: "orange", part: "edge" }, dashed: true },
  warning: { paint: { color: "yellow" }, dashed: true },
} as const satisfies Record<TreemapOutline, { paint: ChartPaint; dashed: boolean }>;

/** A chip on a tile, like `Badge`. */
export interface TreemapBadge {
  readonly label: string;
  readonly tone?: BadgeTone | undefined;
}

/** Each badge tone's palette color on canvas. */
export const TREEMAP_BADGE_COLORS = {
  neutral: "gray",
  asks: "yellow",
  info: "blue",
  positive: "teal",
  warning: "orange",
  danger: "red",
} as const satisfies Record<BadgeTone, ChartColor>;

/**
 * A pin in a tile's lower left, drawn even where no label fits: a person's face (their photo, or
 * initials in their color), a model's mark, or a state's icon. Its tip shows on hover. A model or
 * state takes an icon in a color, or an app's own mark (`mark`, an element that renders an SVG),
 * drawn as it is, with `currentColor` in the chart's text color.
 */
export type TreemapPin =
  | {
      readonly kind: "person";
      readonly name: string;
      readonly color: ChartColor;
      readonly avatar?: string | undefined;
      readonly tip: string;
    }
  | {
      readonly kind: "model" | "state";
      readonly icon: Icon;
      readonly color: ChartColor;
      readonly tip: string;
    }
  | { readonly kind: "model" | "state"; readonly mark: ReactNode; readonly tip: string };

/** A node in the tree: a folder with children, or a leaf with a size. */
export interface TreemapNode {
  /** Unique in the tree; a file's path makes a good one, so other charts' `refs` find it. */
  readonly id: string;
  readonly name: string;
  /** A leaf's size; a folder's is the sum of its children's. */
  readonly size?: number | undefined;
  /** A leaf without one takes its parent's; a folder without one, its biggest child's. */
  readonly color?: TreemapColor | undefined;
  readonly badges?: ReadonlyArray<TreemapBadge> | undefined;
  /** Shown in a top-level group's header. */
  readonly icon?: Icon | undefined;
  readonly children?: ReadonlyArray<TreemapNode> | undefined;
  /** Drawn faded, behind whatever else is highlighted. */
  readonly dim?: boolean | undefined;
  readonly outline?: TreemapOutline | undefined;
  /** Up to three are drawn: who, which model, what state. */
  readonly pins?: ReadonlyArray<TreemapPin> | undefined;
  /** A second line under the name, when the tile is tall enough: "+130 −6". */
  readonly note?: string | undefined;
}

/** A node with its total size, its color worked out, and the path to it. */
export interface TreemapMeasured {
  readonly node: TreemapNode;
  readonly value: number;
  readonly color: TreemapColor;
  readonly path: ReadonlyArray<TreemapNode>;
  readonly children: ReadonlyArray<TreemapMeasured>;
}

/** A node's path below the root, which is how it's named, copied, and hidden. */
export function treemapPath(item: TreemapMeasured): string {
  return item.path
    .slice(1)
    .map((node) => node.name)
    .join("/");
}

/**
 * Sums sizes up the tree, largest first, leaving out empty nodes and the paths in `hidden`. A leaf
 * without a color takes its parent's, and a folder without one its biggest child's, so a closed
 * folder still reads.
 */
export function measureTree(
  node: TreemapNode,
  hidden: ReadonlySet<string>,
  color: TreemapColor = "gray",
  path: ReadonlyArray<TreemapNode> = [],
): TreemapMeasured {
  const own = node.color ?? color;
  const trail = [...path, node];
  const children = (node.children ?? [])
    .map((child) => measureTree(child, hidden, own, trail))
    .filter((child) => child.value > 0 && !hidden.has(treemapPath(child)))
    // Ties break by id, so one tree always lays out the same way.
    .sort((a, b) => b.value - a.value || (a.node.id < b.node.id ? -1 : 1));
  const value = node.children
    ? children.reduce((sum, child) => sum + child.value, 0)
    : (node.size ?? 0);
  return { node, value, color: node.color ?? children[0]?.color ?? own, path: trail, children };
}

/** Every app mark a tree's pins draw, once each, in the order they're first met. */
export function marksIn(root: TreemapNode): Array<ReactNode> {
  const marks: Array<ReactNode> = [];
  const visit = (node: TreemapNode) => {
    for (const pin of node.pins ?? []) {
      if ("mark" in pin && !marks.includes(pin.mark)) {
        marks.push(pin.mark);
      }
    }
    for (const child of node.children ?? []) {
      visit(child);
    }
  };
  visit(root);
  return marks;
}

/** A rectangle. */
export interface TreemapRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The worst aspect ratio of a row of areas laid along a side `side` long. */
function worst(row: ReadonlyArray<number>, side: number): number {
  const sum = row.reduce((total, area) => total + area, 0);
  const [least, most] = valueExtent(row);
  return Math.max((side * side * most) / (sum * sum), (sum * sum) / (side * side * least));
}

/**
 * Squarified layout (Bruls, Huizing, van Wijk): add areas to a row along the shorter side while
 * that keeps the row's tiles closer to square, then lay the row and carry on in what's left.
 */
export function squarify(values: ReadonlyArray<number>, rect: TreemapRect): Array<TreemapRect> {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0 || rect.w <= 0 || rect.h <= 0) {
    return values.map(() => ({ ...rect, w: 0, h: 0 }));
  }
  const areas = values.map((value) => (value / total) * rect.w * rect.h);
  const out: Array<TreemapRect> = [];
  let { x, y, w, h } = rect;
  let row: Array<number> = [];
  const lay = () => {
    const sum = row.reduce((total2, area) => total2 + area, 0);
    if (w >= h) {
      const width = sum / h;
      let top = y;
      for (const area of row) {
        out.push({ x, y: top, w: width, h: area / width });
        top += area / width;
      }
      x += width;
      w -= width;
    } else {
      const height = sum / w;
      let left = x;
      for (const area of row) {
        out.push({ x: left, y, w: area / height, h: height });
        left += area / height;
      }
      y += height;
      h -= height;
    }
    row = [];
  };
  for (const area of areas) {
    const side = Math.min(w, h);
    if (row.length > 0 && worst([...row, area], side) > worst(row, side)) {
      lay();
    }
    row.push(area);
  }
  if (row.length > 0) {
    lay();
  }
  return out;
}

/** A tile, laid out once in the treemap's space, from 0 to 1 on each axis. */
export interface TreemapTile {
  readonly item: TreemapMeasured;
  readonly index: number;
  readonly rect: TreemapRect;
  /** Where its children sit: under its header strip and inside its padding. */
  readonly content: TreemapRect;
  /** 0 for the root's children. */
  readonly depth: number;
  /** Its parent's index in the tiles, or -1 under the root. */
  readonly parent: number;
}

/** A header strip's height and a folder's padding, in pixels when the folder shows open. */
export interface TreemapSpacing {
  readonly header: number;
  readonly inset: number;
}

export const TREEMAP_SPACING: TreemapSpacing = { header: 20, inset: 3 };
export const THUMBNAIL_SPACING: TreemapSpacing = { header: 2, inset: 1 };

const flip = (rect: TreemapRect): TreemapRect => ({ x: rect.y, y: rect.x, w: rect.h, h: rect.w });

/**
 * Every tile in the tree, laid out once for a box `width` by `height` pixels and stored from 0 to
 * 1, so zooming is a transform. A folder's header and padding are sized for the zoom at which it
 * first opens, `levels` below the folder that fills the view, so they read as the sketch's 20 and
 * 3 pixels there and grow as you zoom further in.
 */
export function layoutTreemap(
  root: TreemapMeasured,
  width: number,
  height: number,
  levels: number,
  spacing: TreemapSpacing = TREEMAP_SPACING,
): Array<TreemapTile> {
  // A portrait box is laid out as its landscape twin turned on its side, so one tree keeps one
  // shape, with the same neighbors, on a desktop and a phone.
  const portrait = height > width;
  const lay = (values: ReadonlyArray<number>, area: TreemapRect) =>
    portrait ? squarify(values, flip(area)).map(flip) : squarify(values, area);
  const tiles: Array<TreemapTile> = [];
  const whole: TreemapRect = { x: 0, y: 0, w: width, h: height };
  // The content of the folder at each depth on the way down, the root's first.
  const place = (
    items: ReadonlyArray<TreemapMeasured>,
    area: TreemapRect,
    depth: number,
    parent: number,
    trail: ReadonlyArray<TreemapRect>,
  ) => {
    const rects = lay(
      items.map((item) => item.value),
      area,
    );
    items.forEach((item, at) => {
      const rect = rects[at];
      if (!rect || rect.w <= 0 || rect.h <= 0) {
        return;
      }
      // The folder that fills the view when this one first opens, and the scale it's drawn at then.
      const filling = trail[Math.max(0, depth - levels + 2)] ?? whole;
      const sx = width / filling.w;
      const sy = height / filling.h;
      const header = Math.min(spacing.header / sy, rect.h / 2);
      const inset = Math.min(spacing.inset / sx, rect.w / 4);
      const content: TreemapRect = {
        x: rect.x + inset,
        y: rect.y + header,
        w: Math.max(0, rect.w - inset * 2),
        h: Math.max(0, rect.h - header - Math.min(spacing.inset / sy, rect.h / 4)),
      };
      const index = tiles.length;
      tiles.push({
        item,
        index,
        rect: scaleRect(rect, width, height),
        content: scaleRect(content, width, height),
        depth,
        parent,
      });
      if (item.children.length > 0) {
        place(item.children, content, depth + 1, index, [...trail, content]);
      }
    });
  };
  place(root.children, whole, 0, -1, [whole]);
  return tiles;
}

function scaleRect(rect: TreemapRect, width: number, height: number): TreemapRect {
  return { x: rect.x / width, y: rect.y / height, w: rect.w / width, h: rect.h / height };
}

/** How a tile shows at one zoom: hidden inside a closed folder, as a tile, or open with its children inside. */
export type TreemapShow = "hidden" | "tile" | "open";

/** A zoom: pixels per unit of the treemap's space on each axis, and the plot's size in pixels. */
export interface TreemapScale {
  readonly kx: number;
  readonly ky: number;
  readonly width: number;
  readonly height: number;
}

/** The zoom a view of the plot shows. */
export function treemapScale(view: ChartView, width: number, height: number): TreemapScale {
  return {
    kx: width / (view.x[1] - view.x[0]),
    ky: height / (view.y[1] - view.y[0]),
    width,
    height,
  };
}

/** Whether a folder's content is at least as big as the plot, so it counts as zoomed into. */
function fills(tile: TreemapTile, scale: TreemapScale): boolean {
  return (
    tile.content.w * scale.kx >= scale.width * 0.98 &&
    tile.content.h * scale.ky >= scale.height * 0.98
  );
}

/** How many folders above `tile` fill the plot: the levels counted from below them. */
function filledAbove(
  tiles: ReadonlyArray<TreemapTile>,
  tile: TreemapTile,
  scale: TreemapScale,
): number {
  // Walking up, a folder that doesn't fill the plot means none below it counts, so what's left
  // at the root is the run of filling folders from the top. It's read on every paint, so it
  // keeps no list.
  let filled = 0;
  for (let at = tile.parent; at !== -1; at = tiles[at]?.parent ?? -1) {
    const parent = tiles[at];
    filled = parent && fills(parent, scale) ? filled + 1 : 0;
  }
  return filled;
}

/** A tile's depth below the deepest folder that fills the plot: 0 for that folder's children. */
export function relativeDepth(
  tiles: ReadonlyArray<TreemapTile>,
  tile: TreemapTile,
  scale: TreemapScale,
): number {
  return tile.depth - filledAbove(tiles, tile, scale);
}

/** Whether a folder at `depth` below the filling folder opens at this size, with room for its header and children. */
function opens(
  tile: TreemapTile,
  depth: number,
  levels: number,
  scale: TreemapScale,
  spacing: TreemapSpacing,
): boolean {
  return (
    tile.item.children.length > 0 &&
    depth < levels - 1 &&
    tile.rect.w * scale.kx > Math.max(spacing.header * 3, 24) &&
    tile.rect.h * scale.ky > spacing.header * 2 + 8
  );
}

/**
 * How a tile shows at a zoom, as the sketch's treemap decided when it laid out each folder: shown
 * when every folder above it, below the one that fills the plot, opens; open itself when it has
 * room. A folder that fills the plot is hidden, since its children fill it.
 */
export function tileShow(
  tiles: ReadonlyArray<TreemapTile>,
  tile: TreemapTile,
  scale: TreemapScale,
  levels: number,
  spacing: TreemapSpacing = TREEMAP_SPACING,
): TreemapShow {
  if (tile.item.children.length > 0 && fills(tile, scale)) {
    return "hidden";
  }
  const filled = filledAbove(tiles, tile, scale);
  let depth = tile.depth - filled - 1;
  for (let at = tile.parent; depth >= 0 && at !== -1; at = tiles[at]?.parent ?? -1, depth -= 1) {
    const parent = tiles[at];
    if (!parent || !opens(parent, depth, levels, scale, spacing)) {
      return "hidden";
    }
  }
  return opens(tile, tile.depth - filled, levels, scale, spacing) ? "open" : "tile";
}

/** The folders a view is zoomed into, outermost first: each one's content holds the whole view. */
export function zoomTrail(tiles: ReadonlyArray<TreemapTile>, view: ChartView): Array<TreemapTile> {
  const slack = 1e-6;
  const holds = (rect: TreemapRect) =>
    rect.x <= view.x[0] + slack &&
    rect.x + rect.w >= view.x[1] - slack &&
    rect.y <= view.y[0] + slack &&
    rect.y + rect.h >= view.y[1] - slack;
  const trail: Array<TreemapTile> = [];
  for (const tile of tiles) {
    // Tiles come parent first, so a folder holding the view follows the last one found.
    const parent = trail.at(-1)?.index ?? -1;
    if (tile.parent === parent && tile.item.children.length > 0 && holds(tile.content)) {
      trail.push(tile);
    }
  }
  return trail;
}

/** Where a tile's pins go in pixels: a row in its lower left, smaller on a small tile, none on a tiny one. */
export function pinBoxes(rect: TreemapRect, count: number): Array<TreemapRect> {
  const size = Math.min(16, rect.h - 6, (rect.w - 6) / count - 3);
  if (size < 7) {
    return [];
  }
  return Array.from({ length: count }, (_, at) => ({
    x: rect.x + 4 + at * (size + 3),
    y: rect.y + rect.h - 4 - size,
    w: size,
    h: size,
  }));
}

/** The tile an arrow key moves to: the nearest one shown at the same depth whose center lies that way. */
export function nextTile(
  candidates: ReadonlyArray<TreemapTile>,
  from: TreemapTile,
  direction: "left" | "right" | "up" | "down",
): TreemapTile | undefined {
  const center = (tile: TreemapTile) => ({
    x: tile.rect.x + tile.rect.w / 2,
    y: tile.rect.y + tile.rect.h / 2,
  });
  const origin = center(from);
  const [dx, dy] =
    direction === "left"
      ? [-1, 0]
      : direction === "right"
        ? [1, 0]
        : direction === "up"
          ? [0, -1]
          : [0, 1];
  let best: { tile: TreemapTile; score: number } | undefined;
  for (const tile of candidates) {
    if (tile === from) {
      continue;
    }
    const c = center(tile);
    const along = (c.x - origin.x) * dx + (c.y - origin.y) * dy;
    const score = along + (Math.abs((c.x - origin.x) * dy) + Math.abs((c.y - origin.y) * dx)) * 2;
    if (along > 0 && (!best || score < best.score)) {
      best = { tile, score };
    }
  }
  return best?.tile;
}

/** A tile color as a paint: a palette color's part, or its step on a scale. */
export function treemapPaint(color: TreemapColor, part: "fill" | "edge"): ChartPaint {
  if (typeof color === "string") {
    return { color, part };
  }
  if ("step" in color) {
    return { heat: color.step / (TREEMAP_STEPS - 1), hue: color.color };
  }
  return "diff" in color ? { diff: color.diff } : { heat: color.heat };
}
