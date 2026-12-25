import type { ChartInterval } from "../internal/scale.ts";

/** What a benchmark did between two runs: got faster, got slower, or stayed within its noise. */
export type BenchmarkVerdict = "faster" | "slower" | "same";

/** A benchmark measured in two runs, with every sample of each. */
export interface BeforeAfterBenchmark {
  readonly id: string;
  readonly name: string;
  /** The suite it belongs to, which groups its row with its neighbors'. */
  readonly suite: string;
  readonly before: ReadonlyArray<number>;
  readonly after: ReadonlyArray<number>;
  /** Whether a lower value is better (time per operation, the default) or a higher one (operations a second). */
  readonly better?: "lower" | "higher" | undefined;
  /** How a sample reads in this benchmark's own unit, over the chart's `format`: operations a second. */
  readonly format?: ((value: number) => string) | undefined;
}

/** One run's samples, summed up. */
export interface BenchmarkSampleStats {
  readonly n: number;
  readonly mean: number;
  /** The sample standard deviation, 0 with fewer than two samples. */
  readonly sd: number;
  readonly min: number;
  readonly max: number;
}

/**
 * How a benchmark changed, as a ratio of cost: after over before for a benchmark where lower is
 * better, before over after where higher is, so below 1 is always faster. `low` and `high` are its
 * 95% confidence interval.
 */
export interface BenchmarkComparison {
  readonly ratio: number;
  readonly low: number;
  readonly high: number;
  readonly verdict: BenchmarkVerdict;
  readonly before: BenchmarkSampleStats;
  readonly after: BenchmarkSampleStats;
}

/** Sums up one run's samples. */
export function benchmarkSampleStats(samples: ReadonlyArray<number>): BenchmarkSampleStats {
  const n = samples.length;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const value of samples) {
    sum += value;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const mean = n > 0 ? sum / n : 0;
  let squares = 0;
  for (const value of samples) {
    squares += (value - mean) ** 2;
  }
  return {
    n,
    mean,
    sd: n > 1 ? Math.sqrt(squares / (n - 1)) : 0,
    min: n > 0 ? min : 0,
    max: n > 0 ? max : 0,
  };
}

/** Student's t at 97.5% for 1 to 30 degrees of freedom, for a two-sided 95% interval. */
const T_975 = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145,
  2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048,
  2.045, 2.042,
];

/** Student's t at 97.5% for `df` degrees of freedom, easing toward 1.96 past the table. */
export function tQuantile(df: number): number {
  if (!(df >= 1)) {
    return T_975[0] ?? 12.706;
  }
  if (df <= 30) {
    return T_975[Math.floor(df) - 1] ?? 2.042;
  }
  return 1.96 + (0.082 * 30) / df;
}

/**
 * Compares a benchmark's two runs. The change is the ratio of their means, and its interval comes
 * from the log of that ratio: each mean's standard error over the mean (the delta method), added,
 * with Welch's degrees of freedom for Student's t. An interval that holds 1 is no change. With
 * fewer than two samples in either run there's no noise to measure, so it's no change.
 */
export function compareBenchmark(benchmark: BeforeAfterBenchmark): BenchmarkComparison {
  const before = benchmarkSampleStats(benchmark.before);
  const after = benchmarkSampleStats(benchmark.after);
  const higher = benchmark.better === "higher";
  const ratio =
    before.mean > 0 && after.mean > 0
      ? higher
        ? before.mean / after.mean
        : after.mean / before.mean
      : 1;
  if (before.n < 2 || after.n < 2 || before.mean <= 0 || after.mean <= 0) {
    return {
      ratio,
      low: Math.min(ratio, 1),
      high: Math.max(ratio, 1),
      verdict: "same",
      before,
      after,
    };
  }
  const a = before.sd ** 2 / (before.n * before.mean ** 2);
  const b = after.sd ** 2 / (after.n * after.mean ** 2);
  const spread = Math.sqrt(a + b);
  const df =
    a + b > 0 ? (a + b) ** 2 / (a ** 2 / (before.n - 1) + b ** 2 / (after.n - 1)) : Infinity;
  const reach = tQuantile(df) * spread;
  const center = Math.log(ratio);
  const low = Math.exp(center - reach);
  const high = Math.exp(center + reach);
  const verdict: BenchmarkVerdict = high < 1 ? "faster" : low > 1 ? "slower" : "same";
  return { ratio, low, high, verdict, before, after };
}

/** A benchmark beside its comparison. */
export interface ComparedBenchmark<B extends BeforeAfterBenchmark> {
  readonly benchmark: B;
  readonly comparison: BenchmarkComparison;
}

/** A row of the chart: a suite's heading, or a benchmark. */
export type BeforeAfterRow<B extends BeforeAfterBenchmark> =
  | {
      readonly kind: "suite";
      readonly suite: string;
      readonly counts: Readonly<Record<BenchmarkVerdict, number>>;
    }
  | ({ readonly kind: "benchmark" } & ComparedBenchmark<B>);

/** How the rows are ordered: changes first (slower, then faster, each biggest first), or by name. */
export type BeforeAfterSort = "change" | "name";

/** How many of each verdict. */
export function verdictCounts(
  compared: ReadonlyArray<ComparedBenchmark<BeforeAfterBenchmark>>,
): Record<BenchmarkVerdict, number> {
  const counts = { faster: 0, slower: 0, same: 0 };
  for (const each of compared) {
    counts[each.comparison.verdict] += 1;
  }
  return counts;
}

const VERDICT_RANK: Record<BenchmarkVerdict, number> = { slower: 0, faster: 1, same: 2 };

/**
 * The order rows sort by change: what changed before what didn't, slower before faster, each by
 * how far it moved, biggest first, and no change from slower to faster.
 */
function changeOrder(
  a: BenchmarkComparison | undefined,
  b: BenchmarkComparison | undefined,
): number {
  if (!a || !b) {
    return 0;
  }
  const rank = VERDICT_RANK[a.verdict] - VERDICT_RANK[b.verdict];
  if (rank !== 0) {
    return rank;
  }
  return a.verdict === "same"
    ? b.ratio - a.ratio
    : Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio));
}

/**
 * The chart's rows: benchmarks sorted by change (the most slowed first) or by name, with the
 * verdicts in `hidden` left out. Grouped, each suite gets a heading row over its benchmarks, and
 * suites sort by their most slowed benchmark, or by name; a suite with nothing left shows no heading.
 */
export function beforeAfterRows<B extends BeforeAfterBenchmark>(
  compared: ReadonlyArray<ComparedBenchmark<B>>,
  options: {
    readonly sort: BeforeAfterSort;
    readonly group: boolean;
    readonly hidden?: ReadonlySet<BenchmarkVerdict> | undefined;
  },
): Array<BeforeAfterRow<B>> {
  const byName = (a: ComparedBenchmark<B>, b: ComparedBenchmark<B>) =>
    a.benchmark.name.localeCompare(b.benchmark.name);
  const order =
    options.sort === "name"
      ? byName
      : (a: ComparedBenchmark<B>, b: ComparedBenchmark<B>) =>
          changeOrder(a.comparison, b.comparison) || byName(a, b);
  const shown = compared.filter((each) => !options.hidden?.has(each.comparison.verdict));
  const benchmarkRow = (each: ComparedBenchmark<B>): BeforeAfterRow<B> => ({
    kind: "benchmark",
    ...each,
  });
  if (!options.group) {
    return [...shown].sort(order).map(benchmarkRow);
  }
  const suites = new Map<string, Array<ComparedBenchmark<B>>>();
  for (const each of shown) {
    const list = suites.get(each.benchmark.suite) ?? [];
    list.push(each);
    suites.set(each.benchmark.suite, list);
  }
  const groups = [...suites].map(([suite, members]) => ({
    suite,
    members: [...members].sort(order),
  }));
  groups.sort((a, b) =>
    options.sort === "name"
      ? a.suite.localeCompare(b.suite)
      : changeOrder(a.members[0]?.comparison, b.members[0]?.comparison) ||
        a.suite.localeCompare(b.suite),
  );
  return groups.flatMap(({ suite, members }) => [
    { kind: "suite" as const, suite, counts: verdictCounts(members) },
    ...members.map(benchmarkRow),
  ]);
}

/** The narrowest the axis gets, as a log ratio: ±5%. */
const MIN_REACH = Math.log(1.05);

/**
 * The axis in log ratio, centered on no change and wide enough for every interval, so a halving
 * and a doubling sit the same distance from the middle.
 */
export function changeDomain(
  compared: ReadonlyArray<ComparedBenchmark<BeforeAfterBenchmark>>,
): ChartInterval {
  let reach = MIN_REACH;
  for (const { comparison } of compared) {
    reach = Math.max(
      reach,
      Math.abs(Math.log(comparison.low)),
      Math.abs(Math.log(comparison.high)),
    );
  }
  return [-reach * 1.08, reach * 1.08];
}

/**
 * The changes the axis can mark, as log ratios, nearest no change first, so where they crowd the
 * axis keeps no change and the ticks around it.
 */
export const CHANGE_TICKS: ReadonlyArray<number> = [
  -90, -75, -50, -30, -20, -10, -5, -2, -1, 0, 1, 2, 5, 10, 20, 30, 50, 100, 200, 400, 900,
]
  .map((percent) => Math.log1p(percent / 100))
  .sort((a, b) => Math.abs(a) - Math.abs(b));
