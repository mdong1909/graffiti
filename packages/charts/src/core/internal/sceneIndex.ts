import type { ChartPoint } from "../../internal/curve.ts";
import { isPointable, markBox, orderMarks, pathStretches, warnChart } from "../scene.ts";
import type { ChartBox, ChartIndexedMark, ChartMark, ChartPath } from "../scene.ts";
import type { ChartTransform } from "./transform.ts";

/** Which way the keys move focus between marks. */
export type ChartDirection = "left" | "right" | "up" | "down";

/**
 * A scene: the marks in drawing order and a uniform grid over their boxes in data space, so drawing
 * reads only what's in view and the pointer finds a mark among 20,000 in a few cells. Built when
 * the marks change, never when the view does.
 */
export interface ChartScene<D> {
  readonly marks: ReadonlyArray<ChartMark<D>>;
  /** Each pointable mark's index by its id. */
  readonly byId: ReadonlyMap<string, number>;
  /**
   * The marks overlapping a box in data space, rules included, in drawing order. The array is
   * reused by the next query, so read it before asking again.
   */
  inBox(x0: number, y0: number, x1: number, y1: number): Int32Array;
  /** The pointable mark under a pixel point, the topmost when several are, else the nearest within `tolerance` pixels; -1 for none. */
  hit(px: number, py: number, transform: ChartTransform, tolerance?: number): number;
  /** The nearest pointable mark from mark `from` in a direction, as the arrow keys move; -1 at the edge. */
  step(from: number, direction: ChartDirection, transform: ChartTransform): number;
  /** The first pointable mark, where the keys start. */
  first(): number;
  /** Whether a pointable mark, or a part of an indexed mark, has the id. */
  has(id: string): boolean;
  /** The datum of the mark or part with the id, or null for none. */
  datumOf(id: string): D | null;
  /** Its extent in data space, or null for a rule or an id nothing has. */
  boxOf(id: string): ChartBox | null;
  /** The mark with the id, or the indexed mark holding the part with it. */
  markOf(id: string): ChartMark<D> | null;
  /** What's under a pixel point, as `hit` finds it, by id: an indexed mark's part when it's there. */
  hitId(px: number, py: number, transform: ChartTransform, tolerance?: number): string | null;
  /** Where the keys move from the mark or part `from`: the parts' own order, else the nearest thing that way. */
  stepId(from: string, direction: ChartDirection, transform: ChartTransform): string | null;
  /** The first mark or part in drawing order, where the keys start. */
  firstId(): string | null;
  /** Visits every pointable mark's and part's id and datum. */
  eachPointable(visit: (id: string, datum: D) => void): void;
}

/** The mark under a point, by its index, and when it's an indexed mark, its part there. */
interface ChartScenePick {
  readonly index: number;
  readonly part: string | null;
}

const MAX_CELLS_PER_SIDE = 512;
/** A mark covering more cells than this is checked on every query instead of filed in each. */
const BIG_MARK_CELLS = 256;

/** Builds the scene and its index from a primitive's marks. */
export function buildScene<D>(input: ReadonlyArray<ChartMark<D>>): ChartScene<D> {
  const marks = orderMarks(input);
  const count = marks.length;
  // The scene hands out only indexes into `marks`.
  const markAt = (index: number): ChartMark<D> =>
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every index comes from the scene, so it's in range
    marks[index];
  const boxes = new Float64Array(count * 4);
  const rules: Array<number> = [];
  const byId = new Map<string, number>();
  const pointable: Array<number> = [];
  // Indexed marks, and every mark the keys can start on, in drawing order.
  const indexed: Array<ChartIndexedMark<D>> = [];
  const starts: Array<number> = [];
  let bx0 = Infinity;
  let by0 = Infinity;
  let bx1 = -Infinity;
  let by1 = -Infinity;
  // How far past its box a mark reaches in pixels (a dot's radius, a sliver's minimum width).
  let reach = 0;
  for (let index = 0; index < count; index += 1) {
    const mark = markAt(index);
    if (isPointable(mark)) {
      if (byId.has(mark.id)) {
        warnChart(
          `two marks share the id ${JSON.stringify(mark.id)}, so pointing, selecting, and the keys reach only the last.`,
        );
      }
      byId.set(mark.id, index);
      pointable.push(index);
      starts.push(index);
    } else if (mark.kind === "indexed") {
      indexed.push(mark);
      starts.push(index);
    }
    const box = markBox(mark);
    if (!box) {
      rules.push(index);
      boxes.fill(Number.NaN, index * 4, index * 4 + 4);
      continue;
    }
    boxes[index * 4] = box.x;
    boxes[index * 4 + 1] = box.y;
    boxes[index * 4 + 2] = box.x + box.w;
    boxes[index * 4 + 3] = box.y + box.h;
    bx0 = Math.min(bx0, box.x);
    by0 = Math.min(by0, box.y);
    bx1 = Math.max(bx1, box.x + box.w);
    by1 = Math.max(by1, box.y + box.h);
    if (mark.kind === "point") {
      reach = Math.max(reach, mark.r + (mark.lineWidth ?? 0));
    } else if (mark.kind === "rect") {
      reach = Math.max(reach, mark.minWidth ?? 1);
    } else if (mark.kind === "path") {
      reach = Math.max(
        reach,
        mark.lineWidth ?? 1.5,
        mark.reach ?? 0,
        mark.label ? PATH_LABEL.gap + PATH_LABEL.height : 0,
      );
    }
  }

  const empty = !Number.isFinite(bx0);
  const side = empty
    ? 1
    : Math.max(1, Math.min(MAX_CELLS_PER_SIDE, Math.ceil(Math.sqrt(count / 2))));
  const spanX = empty ? 1 : bx1 - bx0 || 1;
  const spanY = empty ? 1 : by1 - by0 || 1;
  const cellOf = (value: number, origin: number, span: number) =>
    Math.max(0, Math.min(side - 1, Math.floor(((value - origin) / span) * side)));

  // Files each mark in every cell it covers, as one flat array with offsets per cell.
  const big: Array<number> = [];
  const counts = new Int32Array(side * side + 1);
  const ranges = new Int32Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    const at = index * 4;
    if (Number.isNaN(boxes[at])) {
      continue;
    }
    const c0 = cellOf(boxes[at] ?? 0, bx0, spanX);
    const r0 = cellOf(boxes[at + 1] ?? 0, by0, spanY);
    const c1 = cellOf(boxes[at + 2] ?? 0, bx0, spanX);
    const r1 = cellOf(boxes[at + 3] ?? 0, by0, spanY);
    if ((c1 - c0 + 1) * (r1 - r0 + 1) > BIG_MARK_CELLS) {
      big.push(index);
      ranges[at] = -1;
      continue;
    }
    ranges[at] = c0;
    ranges[at + 1] = r0;
    ranges[at + 2] = c1;
    ranges[at + 3] = r1;
    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        counts[row * side + col + 1] = (counts[row * side + col + 1] ?? 0) + 1;
      }
    }
  }
  for (let cell = 1; cell <= side * side; cell += 1) {
    counts[cell] = (counts[cell] ?? 0) + (counts[cell - 1] ?? 0);
  }
  const filed = new Int32Array(counts[side * side] ?? 0);
  const fill = counts.slice(0, side * side);
  for (let index = 0; index < count; index += 1) {
    const at = index * 4;
    if (Number.isNaN(boxes[at]) || ranges[at] === -1) {
      continue;
    }
    for (let row = ranges[at + 1] ?? 0; row <= (ranges[at + 3] ?? 0); row += 1) {
      for (let col = ranges[at] ?? 0; col <= (ranges[at + 2] ?? 0); col += 1) {
        const cell = row * side + col;
        filed[fill[cell] ?? 0] = index;
        fill[cell] = (fill[cell] ?? 0) + 1;
      }
    }
  }

  const seen = new Uint32Array(count);
  let query = 0;
  // Every query fills the same array, so drawing and hit testing allocate nothing per mark.
  const found = new Int32Array(count);

  const inBox = (x0: number, y0: number, x1: number, y1: number): Int32Array => {
    query += 1;
    if (query === 0xff_ff_ff_ff) {
      seen.fill(0);
      query = 1;
    }
    let size = 0;
    const take = (index: number) => {
      if (seen[index] === query) {
        return;
      }
      seen[index] = query;
      const at = index * 4;
      if (
        (boxes[at] ?? 0) <= x1 &&
        (boxes[at + 2] ?? 0) >= x0 &&
        (boxes[at + 1] ?? 0) <= y1 &&
        (boxes[at + 3] ?? 0) >= y0
      ) {
        found[size] = index;
        size += 1;
      }
    };
    if (!empty && x1 >= bx0 && x0 <= bx1 && y1 >= by0 && y0 <= by1) {
      const c0 = cellOf(x0, bx0, spanX);
      const c1 = cellOf(x1, bx0, spanX);
      const r0 = cellOf(y0, by0, spanY);
      const r1 = cellOf(y1, by0, spanY);
      for (let row = r0; row <= r1; row += 1) {
        for (let col = c0; col <= c1; col += 1) {
          const cell = row * side + col;
          for (let at = counts[cell] ?? 0; at < (counts[cell + 1] ?? 0); at += 1) {
            take(filed[at] ?? 0);
          }
        }
      }
      for (const index of big) {
        take(index);
      }
    }
    for (const index of rules) {
      found[size] = index;
      size += 1;
    }
    return found.subarray(0, size).sort();
  };

  const distance = (index: number, px: number, py: number, t: ChartTransform): number =>
    pixelDistance(markAt(index), px, py, t);

  // The mark under a point and, when it's an indexed mark, its part there.
  const pick = (px: number, py: number, t: ChartTransform, tolerance: number): ChartScenePick => {
    const pad = tolerance + reach;
    const xa = t.invertX(px - pad);
    const xb = t.invertX(px + pad);
    const ya = t.invertY(py - pad);
    const yb = t.invertY(py + pad);
    const candidates = inBox(
      Math.min(xa, xb),
      Math.min(ya, yb),
      Math.max(xa, xb),
      Math.max(ya, yb),
    );
    let best = -1;
    let bestDistance = tolerance;
    // Later marks draw on top, so the last one at distance 0 wins.
    for (let at = candidates.length - 1; at >= 0; at -= 1) {
      const index = candidates[at] ?? 0;
      const mark = markAt(index);
      if (mark.kind === "indexed") {
        const part = mark.partAt(px, py, t);
        if (part !== null) {
          return { index, part };
        }
        continue;
      }
      if (!isPointable(mark)) {
        continue;
      }
      const d = distance(index, px, py, t);
      if (d === 0) {
        return { index, part: null };
      }
      if (d < bestDistance) {
        bestDistance = d;
        best = index;
      }
    }
    return { index: best, part: null };
  };

  const hit = (px: number, py: number, t: ChartTransform, tolerance = 4): number =>
    pick(px, py, t, tolerance).index;

  const ownerOf = (id: string): ChartIndexedMark<D> | null =>
    byId.has(id) ? null : (indexed.find((mark) => mark.datumOf(id) !== undefined) ?? null);

  const boxOf = (id: string): ChartBox | null => {
    const index = byId.get(id);
    if (index !== undefined) {
      return markBox(markAt(index));
    }
    return ownerOf(id)?.boxOf(id) ?? null;
  };

  const center = (index: number, t: ChartTransform): [number, number] => {
    const mark = markAt(index);
    if (mark.kind === "rule") {
      return mark.axis === "x" ? [t.x(mark.at), t.height / 2] : [t.width / 2, t.y(mark.at)];
    }
    const at = index * 4;
    const box = {
      x: boxes[at] ?? 0,
      y: boxes[at + 1] ?? 0,
      w: (boxes[at + 2] ?? 0) - (boxes[at] ?? 0),
      h: (boxes[at + 3] ?? 0) - (boxes[at + 1] ?? 0),
    };
    return boxCenter(box, t, mark.kind === "rect");
  };

  const stepFromPoint = (
    fx: number,
    fy: number,
    skip: number,
    direction: ChartDirection,
    t: ChartTransform,
  ) => {
    let best = -1;
    let bestScore = Infinity;
    for (const index of pointable) {
      if (index === skip) {
        continue;
      }
      const [x, y] = center(index, t);
      const value = score(fx, fy, x, y, direction);
      if (value < bestScore) {
        bestScore = value;
        best = index;
      }
    }
    return { index: best, score: bestScore };
  };

  const step = (from: number, direction: ChartDirection, t: ChartTransform): number => {
    const [fx, fy] = center(from, t);
    return stepFromPoint(fx, fy, from, direction, t).index;
  };

  const stepId = (from: string, direction: ChartDirection, t: ChartTransform): string | null => {
    const owner = ownerOf(from);
    const own = owner?.next?.(from, direction) ?? null;
    if (own !== null) {
      return own;
    }
    const fromIndex = byId.get(from) ?? -1;
    const box = boxOf(from);
    if (fromIndex === -1 && !box) {
      return null;
    }
    const [fx, fy] =
      fromIndex !== -1
        ? center(fromIndex, t)
        : boxCenter(box ?? { x: 0, y: 0, w: 0, h: 0 }, t, true);
    const found = stepFromPoint(fx, fy, fromIndex, direction, t);
    let best = marks[found.index]?.id ?? null;
    let bestScore = found.score;
    // Moving in from a mark, the nearest part of each indexed mark that way competes with the marks.
    for (const mark of indexed) {
      if (mark === owner || !mark.toward) {
        continue;
      }
      const part = mark.toward(t.invertX(fx), t.invertY(fy), direction);
      const partBox = part === null ? null : mark.boxOf(part);
      if (part === null || !partBox) {
        continue;
      }
      const [x, y] = boxCenter(partBox, t, true);
      const value = score(fx, fy, x, y, direction);
      if (value < bestScore) {
        bestScore = value;
        best = part;
      }
    }
    return best;
  };

  const firstId = (): string | null => {
    for (const index of starts) {
      const mark = markAt(index);
      const id = mark.kind === "indexed" ? mark.first() : (mark.id ?? null);
      if (id !== null) {
        return id;
      }
    }
    return null;
  };

  return {
    marks,
    byId,
    inBox,
    hit,
    step,
    first: () => pointable[0] ?? -1,
    has: (id) => byId.has(id) || ownerOf(id) !== null,
    datumOf: (id) => {
      const index = byId.get(id);
      if (index !== undefined) {
        return markAt(index).datum ?? null;
      }
      for (const mark of indexed) {
        const datum = mark.datumOf(id);
        if (datum !== undefined) {
          return datum;
        }
      }
      return null;
    },
    boxOf,
    markOf: (id) => {
      const index = byId.get(id);
      return index !== undefined ? markAt(index) : ownerOf(id);
    },
    hitId: (px, py, t, tolerance = 4) => {
      const found = pick(px, py, t, tolerance);
      return found.part ?? marks[found.index]?.id ?? null;
    },
    stepId,
    firstId,
    eachPointable: (visit) => {
      for (const index of pointable) {
        const mark = markAt(index);
        if (isPointable(mark)) {
          visit(mark.id, mark.datum);
        }
      }
      for (const mark of indexed) {
        mark.each?.(visit);
      }
    },
  };
}

// A bar's or cell's start reads as where it is in time, so left and right move between starts.
function boxCenter(box: ChartBox, t: ChartTransform, start: boolean): [number, number] {
  const x0 = t.x(box.x);
  const x1 = t.x(box.x + box.w);
  return [start ? Math.min(x0, x1) : (x0 + x1) / 2, (t.y(box.y) + t.y(box.y + box.h)) / 2];
}

// How far a candidate at (x, y) is from (fx, fy) the way the keys go; Infinity when it's not that way.
function score(fx: number, fy: number, x: number, y: number, direction: ChartDirection): number {
  const dx = x - fx;
  const dy = y - fy;
  const along =
    direction === "right" ? dx : direction === "left" ? -dx : direction === "down" ? dy : -dy;
  const across = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
  if (along <= 0.5) {
    return Infinity;
  }
  // Left and right stay on a row while there's anything further along it; up and down move
  // to the next row, to whatever is nearest in it.
  return direction === "left" || direction === "right" ? along + across * 8 : along * 4 + across;
}

/** A mark's rectangle in pixels, with its minimum width and inset applied, as it's drawn. */
export function rectPixels(
  mark: {
    x: number;
    y: number;
    w: number;
    h: number;
    minWidth?: number | undefined;
    inset?: number | undefined;
  },
  t: ChartTransform,
) {
  const xa = t.x(mark.x);
  const xb = t.x(mark.x + mark.w);
  const ya = t.y(mark.y);
  const yb = t.y(mark.y + mark.h);
  let x = Math.min(xa, xb);
  let w = Math.abs(xb - xa);
  const inset = mark.inset ?? 0;
  const min = mark.minWidth ?? 1;
  if (w - inset * 2 < min) {
    x += w / 2 - min / 2;
    w = min;
  } else {
    x += inset;
    w -= inset * 2;
  }
  const y = Math.min(ya, yb) + inset;
  const h = Math.max(1, Math.abs(yb - ya) - inset * 2);
  return { x, y, w, h };
}

function segmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const share =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + share * dx), py - (ay + share * dy));
}

/** Stands in for a point a loop's bounds already guarantee. */
const ORIGIN = [0, 0] as const;

function insidePolygon(
  px: number,
  py: number,
  points: ReadonlyArray<readonly [number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i] ?? ORIGIN;
    const [xj, yj] = points[j] ?? ORIGIN;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

const pixelLines = new WeakMap<
  ReadonlyArray<ChartPoint>,
  { transform: ChartTransform; line: ReadonlyArray<ChartPoint> }
>();

/**
 * A line's points in pixels, kept for the transform it was last asked for, so a redraw that isn't
 * a zoom (what's lit changed) and every hit test along it reuse one array.
 */
export function pixelLine(
  points: ReadonlyArray<ChartPoint>,
  t: ChartTransform,
): ReadonlyArray<ChartPoint> {
  const known = pixelLines.get(points);
  if (known?.transform === t) {
    return known.line;
  }
  const line = points.map(([x, y]) => [t.x(x), t.y(y)] as const);
  pixelLines.set(points, { transform: t, line });
  return line;
}

/** How far a pixel point is from a mark as drawn, 0 when it's on it. */
export function pixelDistance<D>(
  mark: ChartMark<D>,
  px: number,
  py: number,
  t: ChartTransform,
): number {
  switch (mark.kind) {
    case "rect": {
      const box = rectPixels(mark, t);
      const dx = Math.max(box.x - px, 0, px - (box.x + box.w));
      const dy = Math.max(box.y - py, 0, py - (box.y + box.h));
      return Math.hypot(dx, dy);
    }
    case "point":
      return Math.max(0, Math.hypot(px - t.x(mark.x), py - t.y(mark.y)) - mark.r);
    case "text":
      return Math.hypot(px - t.x(mark.x) - (mark.dx ?? 0), py - t.y(mark.y) - (mark.dy ?? 0));
    case "rule":
      return mark.axis === "x" ? Math.abs(px - t.x(mark.at)) : Math.abs(py - t.y(mark.at));
    case "indexed":
      return mark.partAt(px, py, t) === null ? Infinity : 0;
    case "card":
      return pixelDistance(
        { kind: "rect", x: mark.x, y: mark.y, w: mark.w, h: mark.h, minWidth: 0 },
        px,
        py,
        t,
      );
    case "custom": {
      if (mark.hit) {
        return mark.hit(px, py, t) ? 0 : Infinity;
      }
      return pixelDistance({ kind: "rect", ...mark.box, minWidth: 0 }, px, py, t);
    }
    case "path": {
      const line = mark.curve === "bezier" ? bezierLine(mark.points, t) : pixelLine(mark.points, t);
      if (mark.close && areaOutlines(mark, t).some((outline) => insidePolygon(px, py, outline))) {
        return 0;
      }
      if (mark.label && onLabel(line, px, py)) {
        return 0;
      }
      let nearest = Infinity;
      for (const stretch of pathStretches(mark, line, [])) {
        nearest = Math.min(nearest, lineDistance(stretch.line, px, py));
      }
      return Math.max(0, nearest - (mark.reach ?? (mark.lineWidth ?? 1.5) / 2));
    }
  }
}

/** How far a path's label sits above its higher end, and how tall it is, in pixels. */
export const PATH_LABEL = { gap: 5, height: 16 } as const;

/** Whether a line in pixels comes back to where it started across, so its label goes beside it. */
export function loopsBack(line: ReadonlyArray<ChartPoint>): boolean {
  return Math.abs((line.at(-1)?.[0] ?? 0) - (line[0]?.[0] ?? 0)) < 4;
}

const bezierLines = new WeakMap<
  ReadonlyArray<ChartPoint>,
  { transform: ChartTransform; line: ReadonlyArray<ChartPoint> }
>();

/** A Bézier path's points in pixels along its curve, for hit testing, kept per transform. */
function bezierLine(
  points: ReadonlyArray<ChartPoint>,
  t: ChartTransform,
): ReadonlyArray<ChartPoint> {
  const known = bezierLines.get(points);
  if (known?.transform === t) {
    return known.line;
  }
  const controls = pixelLine(points, t);
  const line: Array<ChartPoint> = controls.slice(0, 1);
  for (let at = 1; at + 2 < controls.length; at += 3) {
    const [x0, y0] = controls[at - 1] ?? ORIGIN;
    const [x1, y1] = controls[at] ?? ORIGIN;
    const [x2, y2] = controls[at + 1] ?? ORIGIN;
    const [x3, y3] = controls[at + 2] ?? ORIGIN;
    for (let step = 1; step <= 16; step += 1) {
      const s = step / 16;
      const u = 1 - s;
      const a = u * u * u;
      const b = 3 * u * u * s;
      const c = 3 * u * s * s;
      const d = s * s * s;
      line.push([a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3]);
    }
  }
  bezierLines.set(points, { transform: t, line });
  return line;
}

/** Whether a pixel point is in the band a path's label sits in, over the middle of its ends. */
function onLabel(line: ReadonlyArray<ChartPoint>, px: number, py: number): boolean {
  const [x0, y0] = line[0] ?? ORIGIN;
  const [x1, y1] = line.at(-1) ?? ORIGIN;
  const bottom = Math.min(y0, y1) - PATH_LABEL.gap;
  return (
    !loopsBack(line) &&
    px >= Math.min(x0, x1) &&
    px <= Math.max(x0, x1) &&
    py >= bottom - PATH_LABEL.height &&
    py <= bottom
  );
}

/** How far a pixel point is from the nearest part of a line in pixels. */
function lineDistance(line: ReadonlyArray<ChartPoint>, px: number, py: number): number {
  if (line.length === 1) {
    const [ax, ay] = line[0] ?? ORIGIN;
    return Math.hypot(px - ax, py - ay);
  }
  let nearest = Infinity;
  for (let at = 1; at < line.length; at += 1) {
    const [ax, ay] = line[at - 1] ?? ORIGIN;
    const [bx, by] = line[at] ?? ORIGIN;
    nearest = Math.min(nearest, segmentDistance(px, py, ax, ay, bx, by));
  }
  return nearest;
}

const knownOutlines = new WeakMap<
  ChartPath<unknown>,
  { transform: ChartTransform; outlines: ReadonlyArray<ReadonlyArray<ChartPoint>> }
>();

/**
 * A closed path's outlines in pixels, one for each stretch without a gap: along its points and back
 * along its baseline or second line.
 */
function areaOutlines<D>(
  mark: ChartPath<D>,
  t: ChartTransform,
): ReadonlyArray<ReadonlyArray<ChartPoint>> {
  const known = knownOutlines.get(mark);
  if (known?.transform === t) {
    return known.outlines;
  }
  const { close } = mark;
  const along = close && "along" in close ? pixelLine(close.along, t) : [];
  const outlines = pathStretches(mark, pixelLine(mark.points, t), along).map(({ line, back }) => [
    ...line,
    ...(close && "baseline" in close
      ? [
          [line.at(-1)?.[0] ?? 0, t.y(close.baseline)] as const,
          [line[0]?.[0] ?? 0, t.y(close.baseline)] as const,
        ]
      : back.toReversed()),
  ]);
  knownOutlines.set(mark, { transform: t, outlines });
  return outlines;
}
