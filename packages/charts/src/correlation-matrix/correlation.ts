/** One metric sampled over time: a service's request rate, its p99 latency, its CPU. */
export interface CorrelationMetric {
  readonly id: string;
  /** Its name, beside its row and over its column: "p99 latency". */
  readonly label: string;
  /** One value per sample, in the order of the matrix's `times`; NaN for a sample it missed. */
  readonly values: ArrayLike<number>;
  /** How a value reads on the pair's scatter: "120 ms", "42%". */
  readonly format?: ((value: number) => string) | undefined;
}

/** Two metrics, by their index in the matrix's `metrics`, and how they move together. */
export interface CorrelationPair {
  readonly row: number;
  readonly column: number;
  /** Pearson's r, from -1 (one rises as the other falls) to 1 (they rise together); NaN with too few samples. */
  readonly r: number;
}

/** How the matrix draws: every cell, or the lower triangle without the diagonal, since it mirrors. */
export type CorrelationTriangle = "full" | "lower";

/**
 * Pearson's correlation of two series over the samples both have; NaN with fewer than three, or
 * when either doesn't vary.
 */
export function pearson(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const length = Math.min(a.length, b.length);
  let n = 0;
  let sumA = 0;
  let sumB = 0;
  for (let index = 0; index < length; index += 1) {
    const x = a[index] ?? Number.NaN;
    const y = b[index] ?? Number.NaN;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      n += 1;
      sumA += x;
      sumB += y;
    }
  }
  if (n < 3) {
    return Number.NaN;
  }
  const meanA = sumA / n;
  const meanB = sumB / n;
  let cov = 0;
  let varA = 0;
  let varB = 0;
  for (let index = 0; index < length; index += 1) {
    const x = a[index] ?? Number.NaN;
    const y = b[index] ?? Number.NaN;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      cov += (x - meanA) * (y - meanB);
      varA += (x - meanA) ** 2;
      varB += (y - meanB) ** 2;
    }
  }
  if (varA === 0 || varB === 0) {
    return Number.NaN;
  }
  return Math.max(-1, Math.min(1, cov / Math.sqrt(varA * varB)));
}

/** Every metric's correlation with every other, by index; each with itself is 1. */
export function correlationMatrix(
  metrics: ReadonlyArray<Pick<CorrelationMetric, "values">>,
): Array<Array<number>> {
  const matrix = metrics.map(() => metrics.map(() => 1));
  metrics.forEach((a, row) => {
    for (let column = row + 1; column < metrics.length; column += 1) {
      const r = pearson(a.values, metrics[column]?.values ?? []);
      (matrix[row] ?? [])[column] = r;
      (matrix[column] ?? [])[row] = r;
    }
  });
  return matrix;
}

const at = (matrix: ReadonlyArray<ReadonlyArray<number>>, row: number, column: number) => {
  const r = matrix[row]?.[column] ?? Number.NaN;
  return Number.isFinite(r) ? r : 0;
};

/**
 * The metrics in an order that puts the ones that move together side by side: average-linkage
 * clustering on 1 - r, merging the closest clusters first and turning each merge so the two
 * metrics that meet in the middle are the most alike.
 */
export function clusterOrder(matrix: ReadonlyArray<ReadonlyArray<number>>): Array<number> {
  let clusters = matrix.map((_, index) => [index]);
  const distance = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) => {
    let total = 0;
    for (const i of a) {
      for (const j of b) {
        total += 1 - at(matrix, i, j);
      }
    }
    return total / (a.length * b.length);
  };
  while (clusters.length > 1) {
    let best = { a: 0, b: 1, distance: Infinity };
    for (let a = 0; a < clusters.length; a += 1) {
      for (let b = a + 1; b < clusters.length; b += 1) {
        const d = distance(clusters[a] ?? [], clusters[b] ?? []);
        if (d < best.distance - 1e-12) {
          best = { a, b, distance: d };
        }
      }
    }
    const left = clusters[best.a] ?? [];
    const right = clusters[best.b] ?? [];
    // Of the four ways to join them, the one whose meeting ends correlate most.
    const joins = [
      [left, right],
      [left, [...right].reverse()],
      [[...left].reverse(), right],
      [[...left].reverse(), [...right].reverse()],
    ] as const;
    let joined: Array<number> = [...left, ...right];
    let closest = -Infinity;
    for (const [first, second] of joins) {
      const r = at(matrix, first.at(-1) ?? 0, second[0] ?? 0);
      if (r > closest + 1e-12) {
        closest = r;
        joined = [...first, ...second];
      }
    }
    clusters = [
      ...clusters.filter((_, index) => index !== best.a && index !== best.b),
      joined,
    ].sort((x, y) => Math.min(...x) - Math.min(...y));
  }
  return clusters[0] ?? [];
}

/**
 * The cells to draw, in the order given: each pair of places in `order`, every one, or with
 * `"lower"` only those below the diagonal. `place` is where each sits, so a cell's row and column
 * are metric indices and its place is where it's drawn.
 */
export function matrixCells(
  matrix: ReadonlyArray<ReadonlyArray<number>>,
  order: ReadonlyArray<number>,
  triangle: CorrelationTriangle,
): Array<CorrelationPair & { readonly place: readonly [number, number] }> {
  const cells: Array<CorrelationPair & { readonly place: readonly [number, number] }> = [];
  order.forEach((row, y) => {
    order.forEach((column, x) => {
      if (triangle === "lower" && x >= y) {
        return;
      }
      cells.push({ row, column, r: matrix[row]?.[column] ?? Number.NaN, place: [x, y] });
    });
  });
  return cells;
}

/** The pairs of different metrics, strongest first, whichever their sign; each pair once. */
export function strongestPairs(
  matrix: ReadonlyArray<ReadonlyArray<number>>,
): Array<CorrelationPair> {
  const pairs: Array<CorrelationPair> = [];
  matrix.forEach((values, row) => {
    for (let column = row + 1; column < values.length; column += 1) {
      const r = values[column] ?? Number.NaN;
      if (Number.isFinite(r)) {
        pairs.push({ row, column, r });
      }
    }
  });
  return pairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
}

/** How strong a correlation is, in words: "strong", "moderate", "weak", or "none". */
export function correlationStrength(r: number): "strong" | "moderate" | "weak" | "none" {
  const size = Math.abs(r);
  return size >= 0.7 ? "strong" : size >= 0.4 ? "moderate" : size >= 0.1 ? "weak" : "none";
}

/** A correlation as it reads in a cell: two decimals with a true minus, 1 as itself, and a dash for none. */
export function correlationText(r: number): string {
  if (!Number.isFinite(r)) {
    return "–";
  }
  const text = Math.abs(r).toFixed(2);
  return text === "1.00" ? (r < 0 ? "−1" : "1") : r < -0.005 ? `−${text}` : text;
}
