import type { ChartView } from "../core/internal/transform.ts";
import { logHeat } from "../core/paint.ts";
import type { ChartBox } from "../core/scene.ts";
import type { ChartInterval } from "../internal/scale.ts";

/**
 * Points to bin, as columns: a million fit in two typed arrays, with no object per point. Values
 * are in the chart's data space (the log of each value on a log axis).
 */
export interface HexbinPoints {
  readonly length: number;
  readonly x: ArrayLike<number>;
  readonly y: ArrayLike<number>;
}

/**
 * Where hexagons sit in data space: pointy-topped, in rows `dy` apart from `y0`, each row's
 * centers `dx` apart from `x0`, with odd rows shifted half a step. A hexagon is `dx` wide and
 * `dy * 4 / 3` tall.
 */
export interface HexLattice {
  readonly x0: number;
  readonly y0: number;
  readonly dx: number;
  readonly dy: number;
}

/** One hexagon with points in it: its place on the lattice, its center in data space, and its count. */
export interface HexBin {
  readonly i: number;
  readonly j: number;
  readonly x: number;
  readonly y: number;
  readonly count: number;
}

/** What binning gives: the hexagons with points, the most any holds, and how many points were binned. */
export interface HexBinning {
  readonly lattice: HexLattice;
  readonly bins: ReadonlyArray<HexBin>;
  readonly max: number;
  readonly total: number;
}

const ROOT3 = Math.sqrt(3);

/** The lattice for hexagons `radius` pixels across their corners, at `perPixel` data units a pixel on each axis. */
export function hexLattice(
  origin: readonly [number, number],
  perPixel: readonly [number, number],
  radius: number,
): HexLattice {
  return {
    x0: origin[0],
    y0: origin[1],
    dx: ROOT3 * radius * perPixel[0],
    dy: 1.5 * radius * perPixel[1],
  };
}

/**
 * The lattice place of the hexagon nearest a point. Rounding to a row and a column lands in one of
 * two candidate hexagons near a row's edge; the nearer center wins, measured as on screen.
 */
export function hexAt(lattice: HexLattice, x: number, y: number): readonly [number, number] {
  const py = (y - lattice.y0) / lattice.dy;
  let j = Math.round(py);
  const px = (x - lattice.x0) / lattice.dx - (j & 1) / 2;
  let i = Math.round(px);
  const py1 = py - j;
  if (Math.abs(py1) * 3 > 1) {
    const px1 = px - i;
    const i2 = i + (px < i ? -1 : 1) / 2;
    const j2 = j + (py < j ? -1 : 1);
    const px2 = px - i2;
    const py2 = py - j2;
    // In units of a hexagon's radius, a column step is √3 and a row step is 1.5.
    if (3 * px1 * px1 + 2.25 * py1 * py1 > 3 * px2 * px2 + 2.25 * py2 * py2) {
      i = i2 + ((j & 1) !== 0 ? 1 : -1) / 2;
      j = j2;
    }
  }
  return [i, j];
}

/** A hexagon's center in data space. */
export function hexCenter(lattice: HexLattice, i: number, j: number): readonly [number, number] {
  return [lattice.x0 + (i + (j & 1) / 2) * lattice.dx, lattice.y0 + j * lattice.dy];
}

/** The box a hexagon covers in data space, for its range in a tooltip. */
export function hexExtent(lattice: HexLattice, bin: Pick<HexBin, "x" | "y">): ChartBox {
  const half = (lattice.dy * 2) / 3;
  return { x: bin.x - lattice.dx / 2, y: bin.y - half, w: lattice.dx, h: half * 2 };
}

/** A hexagon's corners in data space, starting at the top and going clockwise on screen. */
export function hexCorners(
  lattice: HexLattice,
  bin: Pick<HexBin, "x" | "y">,
): Array<readonly [number, number]> {
  const half = lattice.dx / 2;
  const tall = (lattice.dy * 2) / 3;
  return [
    [bin.x, bin.y + tall],
    [bin.x + half, bin.y + tall / 2],
    [bin.x + half, bin.y - tall / 2],
    [bin.x, bin.y - tall],
    [bin.x - half, bin.y - tall / 2],
    [bin.x - half, bin.y + tall / 2],
  ];
}

/**
 * Counts the points inside `extent` in each hexagon of the lattice, in one pass over the columns
 * into a flat array of counts, so a million points take a few milliseconds. Points outside the
 * extent are skipped.
 */
export function hexbin(points: HexbinPoints, lattice: HexLattice, extent: ChartBox): HexBinning {
  const [iLow] = hexAt(lattice, extent.x, extent.y);
  const jLow = Math.floor((extent.y - lattice.y0) / lattice.dy) - 1;
  const jHigh = Math.ceil((extent.y + extent.h - lattice.y0) / lattice.dy) + 1;
  const iFrom = Math.min(iLow, Math.floor((extent.x - lattice.x0) / lattice.dx)) - 1;
  const iTo = Math.ceil((extent.x + extent.w - lattice.x0) / lattice.dx) + 1;
  const columns = iTo - iFrom + 1;
  const rows = jHigh - jLow + 1;
  const counts = new Uint32Array(columns * rows);
  const x1 = extent.x + extent.w;
  const y1 = extent.y + extent.h;
  const { x0, y0, dx, dy } = lattice;
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const x = points.x[index] ?? Number.NaN;
    const y = points.y[index] ?? Number.NaN;
    if (!(x >= extent.x && x <= x1 && y >= extent.y && y <= y1)) {
      continue;
    }
    // `hexAt`, inlined: a million calls returning a pair each would spend most of the time allocating.
    const py = (y - y0) / dy;
    let j = Math.round(py);
    const px = (x - x0) / dx - (j & 1) / 2;
    let i = Math.round(px);
    const py1 = py - j;
    if (Math.abs(py1) * 3 > 1) {
      const px1 = px - i;
      const i2 = i + (px < i ? -1 : 1) / 2;
      const j2 = j + (py < j ? -1 : 1);
      const px2 = px - i2;
      const py2 = py - j2;
      if (3 * px1 * px1 + 2.25 * py1 * py1 > 3 * px2 * px2 + 2.25 * py2 * py2) {
        i = i2 + ((j & 1) !== 0 ? 1 : -1) / 2;
        j = j2;
      }
    }
    const slot = (j - jLow) * columns + (i - iFrom);
    counts[slot] = (counts[slot] ?? 0) + 1;
    total += 1;
  }
  const bins: Array<HexBin> = [];
  let max = 0;
  for (let slot = 0; slot < counts.length; slot += 1) {
    const count = counts[slot] ?? 0;
    if (count === 0) {
      continue;
    }
    const i = (slot % columns) + iFrom;
    const j = Math.floor(slot / columns) + jLow;
    const [x, y] = hexCenter(lattice, i, j);
    bins.push({ i, j, x, y, count });
    max = Math.max(max, count);
  }
  return { lattice, bins, max, total };
}

/** How many points are inside a box in data space, for a brushed region. */
export function countInBox(points: HexbinPoints, box: ChartBox): number {
  const x1 = box.x + box.w;
  const y1 = box.y + box.h;
  let count = 0;
  for (let index = 0; index < points.length; index += 1) {
    const x = points.x[index] ?? Number.NaN;
    const y = points.y[index] ?? Number.NaN;
    if (x >= box.x && x <= x1 && y >= box.y && y <= y1) {
      count += 1;
    }
  }
  return count;
}

/** The smallest and largest value of a column, skipping what isn't a number. */
export function columnExtent(values: ArrayLike<number>): ChartInterval {
  let low = Infinity;
  let high = -Infinity;
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index] ?? Number.NaN;
    if (Number.isFinite(value)) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  return Number.isFinite(low) ? [low, high] : [0, 1];
}

/** How a view is binned: its zoom on each axis in half steps, and the tile its center is in. */
export interface HexDetail {
  /** Zoom on each axis as a power of √2: 0 shows the whole domain, 2 a half of it. */
  readonly level: readonly [number, number];
  /** The area binned, in data space: around the view's tile, past the view on every side, inside the domain. */
  readonly extent: ChartBox;
  /** Data units a pixel at this level, on each axis. */
  readonly perPixel: readonly [number, number];
  /** A key that changes only when the level or the tile does. */
  readonly key: string;
}

/** One axis' level of detail: its zoom level, its tile, the span binned, and data units a pixel. */
function axisDetail(from: number, to: number, start: number, span: number, pixels: number) {
  const viewSpan = Math.abs(to - from) || span;
  const level = Math.max(0, Math.round(2 * Math.log2(span / viewSpan)));
  const levelSpan = span / 2 ** (level / 2);
  const half = levelSpan / 2;
  const tile = Math.floor(((from + to) / 2 - start) / half);
  const center = start + (tile + 0.5) * half;
  const low = Math.max(start, center - levelSpan * 1.25);
  const high = Math.min(start + span, center + levelSpan * 1.25);
  return { level, tile, low, high, perPixel: levelSpan / Math.max(1, pixels) };
}

/**
 * The level of detail for a view, so binning runs again only when the hexagons would grow or
 * shrink by more than √2 or the view moves half its width: zoom rounds to a power of √2 on each
 * axis, and the area binned reaches 1.25 views either side of the middle of the half-view tile the
 * view's center is in, so it always covers the view with room to pan before new bins. The lattice is anchored at the domain's
 * corner, so hexagons at one level stay put across tiles.
 */
export function hexDetail(
  view: ChartView,
  domain: ChartBox,
  plot: readonly [number, number],
): HexDetail {
  const x = axisDetail(view.x[0], view.x[1], domain.x, domain.w, plot[0]);
  const y = axisDetail(Math.min(...view.y), Math.max(...view.y), domain.y, domain.h, plot[1]);
  return {
    level: [x.level, y.level],
    extent: { x: x.low, y: y.low, w: x.high - x.low, h: y.high - y.low },
    perPixel: [x.perPixel, y.perPixel],
    key: `${x.level}:${y.level}:${x.tile}:${y.tile}`,
  };
}

/** A density surface on a square grid over an extent, smoothed, for contours. */
export interface DensityGrid {
  readonly x0: number;
  readonly y0: number;
  /** Data units between samples on each axis. */
  readonly cellW: number;
  readonly cellH: number;
  readonly columns: number;
  readonly rows: number;
  /** Row by row from `y0` up, `columns` a row. */
  readonly values: Float32Array;
  readonly max: number;
}

/** The lowest value each axis can take, in data space: 0 for durations. */
export interface DensityFloor {
  readonly x?: number | undefined;
  readonly y?: number | undefined;
}

/**
 * Blurs a grid in place with three passes of a box blur on each axis, which is close to a Gaussian.
 * An axis that `reflects` mirrors its first cells past its low edge rather than reading zeros there,
 * so mass near a floor folds back in instead of leaking past it.
 */
function blur(
  values: Float32Array,
  columns: number,
  rows: number,
  radius: number,
  reflects: { readonly x: boolean; readonly y: boolean },
): void {
  if (radius < 1) {
    return;
  }
  const scratch = new Float32Array(Math.max(columns, rows));
  const pass = (
    count: number,
    length: number,
    reflect: boolean,
    at: (line: number, index: number) => number,
  ) => {
    const read = (index: number) =>
      index >= length
        ? 0
        : index >= 0
          ? (scratch[index] ?? 0)
          : reflect
            ? (scratch[-index - 1] ?? 0)
            : 0;
    for (let line = 0; line < count; line += 1) {
      for (let index = 0; index < length; index += 1) {
        scratch[index] = values[at(line, index)] ?? 0;
      }
      let sum = 0;
      for (let index = -radius; index <= radius; index += 1) {
        sum += read(index);
      }
      for (let index = 0; index < length; index += 1) {
        values[at(line, index)] = sum / (2 * radius + 1);
        sum += read(index + radius + 1) - read(index - radius);
      }
    }
  };
  for (let round = 0; round < 3; round += 1) {
    pass(rows, columns, reflects.x, (row, column) => row * columns + column);
    pass(columns, rows, reflects.y, (column, row) => row * columns + column);
  }
}

/** Where a density grid runs on one axis, in cells, and whether it starts at a floor. */
interface DensitySpan {
  readonly start: number;
  readonly size: number;
  readonly cells: number;
  readonly floored: boolean;
}

/**
 * Starts an axis' span at its floor when the floor cuts into it, keeping the cells about the same
 * size.
 */
function fromFloor(
  start: number,
  size: number,
  cells: number,
  floor: number | undefined,
): DensitySpan {
  const end = start + size;
  if (floor === undefined || floor < start || floor >= end) {
    return { start, size, cells, floored: false };
  }
  return {
    start: floor,
    size: end - floor,
    cells: Math.max(2, Math.round(((end - floor) / size) * cells)),
    floored: true,
  };
}

/**
 * Counts the points inside `extent` on a grid of `columns` by `rows` cells, then smooths it by
 * `smoothing` cells, for density contours. Where a `floor` cuts into the extent, the grid starts at
 * it and the smoothing reflects there, as a kernel density estimate reflected at a bound does: the
 * mass stays, none of it spills past the floor, and it doesn't pile up against it either.
 */
export function densityGrid(
  points: HexbinPoints,
  extent: ChartBox,
  columns: number,
  rows: number,
  smoothing: number,
  floor: DensityFloor = {},
): DensityGrid {
  const across = fromFloor(extent.x, extent.w, columns, floor.x);
  const up = fromFloor(extent.y, extent.h, rows, floor.y);
  return countAndSmooth(
    points,
    { x: across.start, y: up.start, w: across.size, h: up.size },
    across.cells,
    up.cells,
    smoothing,
    { x: across.floored, y: up.floored },
  );
}

/** Counts the points on a grid over `extent` and smooths it, reflecting at the low edges asked. */
function countAndSmooth(
  points: HexbinPoints,
  extent: ChartBox,
  columns: number,
  rows: number,
  smoothing: number,
  reflects: { readonly x: boolean; readonly y: boolean },
): DensityGrid {
  const values = new Float32Array(columns * rows);
  const cellW = extent.w / columns;
  const cellH = extent.h / rows;
  for (let index = 0; index < points.length; index += 1) {
    const column = Math.floor(((points.x[index] ?? Number.NaN) - extent.x) / cellW);
    const row = Math.floor(((points.y[index] ?? Number.NaN) - extent.y) / cellH);
    if (column >= 0 && column < columns && row >= 0 && row < rows) {
      const slot = row * columns + column;
      values[slot] = (values[slot] ?? 0) + 1;
    }
  }
  blur(values, columns, rows, Math.round(smoothing), reflects);
  let max = 0;
  for (const value of values) {
    max = Math.max(max, value);
  }
  // Samples sit at cell centers.
  return {
    x0: extent.x + cellW / 2,
    y0: extent.y + cellH / 2,
    cellW,
    cellH,
    columns,
    rows,
    values,
    max,
  };
}

/**
 * The box the density reaches `level` within, from the first sample at or above it to the last on
 * each axis, out to those samples' cell edges; null when it never does.
 */
export function densityExtent(grid: DensityGrid, level: number): ChartBox | null {
  let left = Infinity;
  let right = -Infinity;
  let bottom = Infinity;
  let top = -Infinity;
  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      if ((grid.values[row * grid.columns + column] ?? 0) >= level) {
        left = Math.min(left, column);
        right = Math.max(right, column);
        bottom = Math.min(bottom, row);
        top = Math.max(top, row);
      }
    }
  }
  if (left > right) {
    return null;
  }
  const x = grid.x0 - grid.cellW / 2 + left * grid.cellW;
  const y = grid.y0 - grid.cellH / 2 + bottom * grid.cellH;
  return { x, y, w: (right - left + 1) * grid.cellW, h: (top - bottom + 1) * grid.cellH };
}

/**
 * The line where the density crosses `level`, by marching squares, as segments in data space:
 * x0, y0, x1, y1 for each, with crossings placed by linear interpolation. A saddle is split by the
 * value at the square's center.
 */
export function contourSegments(grid: DensityGrid, level: number): Float64Array {
  const { columns, rows, values, cellW, cellH, x0, y0 } = grid;
  const out: Array<number> = [];
  const value = (column: number, row: number) => values[row * columns + column] ?? 0;
  const cross = (a: number, b: number) => (a === b ? 0.5 : (level - a) / (b - a));
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const v00 = value(column, row);
      const v10 = value(column + 1, row);
      const v11 = value(column + 1, row + 1);
      const v01 = value(column, row + 1);
      const index =
        (v00 >= level ? 1 : 0) |
        (v10 >= level ? 2 : 0) |
        (v11 >= level ? 4 : 0) |
        (v01 >= level ? 8 : 0);
      if (index === 0 || index === 15) {
        continue;
      }
      // The crossings on each edge, in grid units: the square's sides at row and row + 1.
      const edge = {
        t: [column + cross(v00, v10), row],
        r: [column + 1, row + cross(v10, v11)],
        b: [column + cross(v01, v11), row + 1],
        l: [column, row + cross(v00, v01)],
      } as const;
      const high = (v00 + v10 + v11 + v01) / 4 >= level;
      const pairs: ReadonlyArray<readonly [keyof typeof edge, keyof typeof edge]> = (() => {
        switch (index) {
          case 1:
          case 14:
            return [["l", "t"]];
          case 2:
          case 13:
            return [["t", "r"]];
          case 3:
          case 12:
            return [["l", "r"]];
          case 4:
          case 11:
            return [["r", "b"]];
          case 5:
            return high
              ? [
                  ["t", "r"],
                  ["b", "l"],
                ]
              : [
                  ["l", "t"],
                  ["r", "b"],
                ];
          case 6:
          case 9:
            return [["t", "b"]];
          case 7:
          case 8:
            return [["l", "b"]];
          case 10:
            return high
              ? [
                  ["l", "t"],
                  ["r", "b"],
                ]
              : [
                  ["t", "r"],
                  ["b", "l"],
                ];
          default:
            return [];
        }
      })();
      for (const [from, to] of pairs) {
        const a = edge[from];
        const b = edge[to];
        out.push(x0 + a[0] * cellW, y0 + a[1] * cellH, x0 + b[0] * cellW, y0 + b[1] * cellH);
      }
    }
  }
  return Float64Array.from(out);
}

/**
 * The levels contours are drawn at, from faint to dense: evenly spaced up to the peak, or on a log
 * scale spaced by powers, so the thin outskirts show beside a dense core.
 */
export function contourLevels(max: number, count: number, log: boolean): Array<number> {
  if (max <= 0) {
    return [];
  }
  return Array.from({ length: count }, (_, index) => {
    const share = (index + 1) / (count + 1);
    // On a log scale, three powers of ten below the peak up to it.
    return log ? max * 10 ** (3 * (share - 1)) : max * share;
  });
}

/**
 * Which band each density sample falls in: 0 below the first level, else one more than the
 * highest level it reaches, for filling between contours.
 */
export function contourBands(grid: DensityGrid, levels: ReadonlyArray<number>): Uint8Array {
  const bands = new Uint8Array(grid.values.length);
  grid.values.forEach((value, index) => {
    let band = 0;
    while (band < levels.length && value >= (levels[band] ?? Infinity)) {
      band += 1;
    }
    bands[index] = band;
  });
  return bands;
}

/**
 * Bounds that leave out the rarest values at either end: the 0.05th and 99.95th percentiles of a
 * sample of the column, so a handful of outliers can't flatten a linear axis.
 */
export function robustExtent(values: ArrayLike<number>, sample = 20_000): ChartInterval {
  const stride = Math.max(1, Math.floor(values.length / sample));
  const picked: Array<number> = [];
  for (let index = 0; index < values.length; index += stride) {
    const value = values[index] ?? Number.NaN;
    if (Number.isFinite(value)) {
      picked.push(value);
    }
  }
  if (picked.length === 0) {
    return [0, 1];
  }
  picked.sort((a, b) => a - b);
  const at = (share: number) => picked[Math.round((picked.length - 1) * share)] ?? 0;
  return [at(0.0005), at(0.9995)];
}

/** A count's share of the busiest bin, from 0 to 1, on a log scale or a linear one. */
export function hexAmount(count: number, max: number, log: boolean): number {
  return log ? logHeat(count, max) : max <= 0 ? 0 : Math.max(0, count) / max;
}
