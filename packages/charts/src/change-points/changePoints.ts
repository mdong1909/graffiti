/** How a change point is found: the window each side, how sure, and how big a step counts. */
export interface ChangePointOptions {
  /** Values compared on each side of a commit; 8 by default. */
  readonly window?: number | undefined;
  /** How many standard errors apart the two sides' means must be; 5 by default. */
  readonly threshold?: number | undefined;
  /** The smallest step that counts, as a share of the mean before it; 0.02 (2%) by default. */
  readonly minStep?: number | undefined;
}

/** Where a benchmark's level moved: the first value at the new level, and by how much. */
export interface DetectedChangePoint {
  /** The index of the first value at the new level, in the values given. */
  readonly index: number;
  /** The mean of the window before it and of the window from it on. */
  readonly before: number;
  readonly after: number;
  /** After over before, less 1: 0.12 is 12% higher. */
  readonly step: number;
  /** How many standard errors apart the two means are. */
  readonly score: number;
}

function meanAndVariance(values: ReadonlyArray<number>, from: number, to: number) {
  let sum = 0;
  for (let index = from; index < to; index += 1) {
    sum += values[index] ?? 0;
  }
  const n = to - from;
  const mean = sum / n;
  let squares = 0;
  for (let index = from; index < to; index += 1) {
    squares += ((values[index] ?? 0) - mean) ** 2;
  }
  return { mean, variance: n > 1 ? squares / (n - 1) : 0 };
}

/**
 * Finds where a series' level steps up or down, with a mean-shift test over a sliding window: at
 * each value, the mean of the `window` values before it is compared with the mean of the `window`
 * from it on, and the gap is measured in standard errors (Welch's t). Where it passes `threshold`
 * and the step is at least `minStep`, it's a candidate; the strongest candidate wins, and no other
 * is kept within a window of it. Missing values (null, a commit that wasn't measured) are skipped,
 * and the indexes returned are the input's.
 */
export function detectChangePoints(
  values: ReadonlyArray<number | null>,
  options: ChangePointOptions = {},
): Array<DetectedChangePoint> {
  const window = Math.max(2, Math.round(options.window ?? 8));
  const threshold = options.threshold ?? 5;
  const minStep = options.minStep ?? 0.02;
  const kept: Array<number> = [];
  const at: Array<number> = [];
  values.forEach((value, index) => {
    if (value !== null && Number.isFinite(value)) {
      kept.push(value);
      at.push(index);
    }
  });
  const candidates: Array<DetectedChangePoint & { readonly position: number }> = [];
  for (let position = window; position + window <= kept.length; position += 1) {
    const left = meanAndVariance(kept, position - window, position);
    const right = meanAndVariance(kept, position, position + window);
    const gap = right.mean - left.mean;
    const error = Math.sqrt((left.variance + right.variance) / window);
    // Two flat windows have no noise to measure against; any gap between them is a step.
    const score = error > 0 ? Math.abs(gap) / error : gap === 0 ? 0 : Infinity;
    const step = left.mean !== 0 ? gap / Math.abs(left.mean) : 0;
    if (score >= threshold && Math.abs(step) >= minStep) {
      candidates.push({
        index: at[position] ?? position,
        position,
        before: left.mean,
        after: right.mean,
        step,
        score,
      });
    }
  }
  const chosen: Array<DetectedChangePoint & { readonly position: number }> = [];
  for (const candidate of [...candidates].sort(
    (a, b) => b.score - a.score || Math.abs(b.step) - Math.abs(a.step),
  )) {
    if (chosen.every((other) => Math.abs(other.position - candidate.position) >= window)) {
      chosen.push(candidate);
    }
  }
  return chosen
    .sort((a, b) => a.index - b.index)
    .map(({ index, before, after, step, score }) => ({ index, before, after, step, score }));
}

/** A stretch between change points and its mean, drawn as the level the series held. */
export interface ChangePointLevel {
  /** The first index in it, and the one after its last. */
  readonly from: number;
  readonly to: number;
  readonly mean: number;
}

/** The levels between change points: the mean of every value from one point to the next. */
export function changePointLevels(
  values: ReadonlyArray<number | null>,
  points: ReadonlyArray<Pick<DetectedChangePoint, "index">>,
): Array<ChangePointLevel> {
  const edges = [0, ...points.map((point) => point.index), values.length];
  const levels: Array<ChangePointLevel> = [];
  for (let at = 1; at < edges.length; at += 1) {
    const from = edges[at - 1] ?? 0;
    const to = edges[at] ?? values.length;
    let sum = 0;
    let count = 0;
    for (let index = from; index < to; index += 1) {
      const value = values[index];
      if (value !== null && value !== undefined && Number.isFinite(value)) {
        sum += value;
        count += 1;
      }
    }
    if (count > 0) {
      levels.push({ from, to, mean: sum / count });
    }
  }
  return levels;
}

/** Whether a step is a regression: up where lower is better, down where higher is. */
export function isRegression(step: number, better: "lower" | "higher" = "lower"): boolean {
  return better === "lower" ? step > 0 : step < 0;
}

/** A commit as the axis and flags name it: the first seven characters of its ID. */
export function shortCommit(id: string): string {
  return id.slice(0, 7);
}
