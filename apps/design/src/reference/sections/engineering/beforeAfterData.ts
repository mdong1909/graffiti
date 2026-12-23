// Made-up benchmark results for the before-and-after demo: a branch of an invented engine
// measured against main, 12 suites of microbenchmarks with a slowdown in the router and a speedup
// in the codec. Every number comes from a seeded random, so the demo draws the same rows each time.
import type { BeforeAfterBenchmark } from "@graffiti/charts/before-after/BeforeAfter.tsx";

import { random } from "./linesAndAreasData.ts";

/** A benchmark with its unit: a time per operation in milliseconds, or operations a second. */
export interface DemoBenchmark extends BeforeAfterBenchmark {
  readonly unit: "ms" | "ops";
}

const SUITES: ReadonlyArray<{
  suite: string;
  names: ReadonlyArray<string>;
  /** The change most of its benchmarks see, and how many of them see it. */
  shift: number;
  share: number;
  unit?: "ops";
}> = [
  {
    suite: "router",
    names: ["match_static", "match_params", "match_wildcard", "build_table", "lookup_cold"],
    shift: 0.14,
    share: 0.7,
  },
  {
    suite: "codec",
    names: ["encode_small", "encode_large", "decode_small", "decode_large", "roundtrip", "varint"],
    shift: -0.22,
    share: 0.8,
  },
  {
    suite: "parser",
    names: ["tokenize", "parse_json", "parse_toml", "parse_yaml", "unicode_idents", "comments"],
    shift: 0.03,
    share: 0.3,
  },
  {
    suite: "layout",
    names: ["flex_rows", "flex_wrap", "grid_auto", "grid_named", "text_measure", "reflow"],
    shift: 0,
    share: 0,
  },
  {
    suite: "storage",
    names: [
      "put_small",
      "put_batch",
      "get_hot",
      "get_cold",
      "scan_prefix",
      "compact",
      "wal_append",
    ],
    shift: 0.08,
    share: 0.3,
  },
  {
    suite: "crypto",
    names: ["sha256_1k", "sha256_1m", "blake3_1k", "blake3_1m", "aes_gcm", "ed25519_sign"],
    shift: 0,
    share: 0,
  },
  {
    suite: "search",
    names: ["index_docs", "query_term", "query_phrase", "query_fuzzy", "rank_bm25"],
    shift: -0.06,
    share: 0.4,
  },
  {
    suite: "compression",
    names: ["deflate_text", "deflate_binary", "inflate_text", "zstd_level3", "zstd_level19"],
    shift: 0,
    share: 0,
  },
  {
    suite: "scheduler",
    names: ["spawn", "yield_hot", "timer_wheel", "steal_idle", "join_all"],
    shift: 0.05,
    share: 0.4,
  },
  {
    suite: "queue",
    names: ["push_pop", "mpmc_contended", "spsc_burst", "batch_drain"],
    shift: -0.1,
    share: 0.5,
    unit: "ops",
  },
  {
    suite: "cache",
    names: ["hit", "miss", "evict_lru", "evict_lfu", "resize"],
    shift: 0,
    share: 0,
  },
  {
    suite: "regex",
    names: ["literal", "alternation", "backtrack", "captures", "unicode_class", "anchored"],
    shift: 0.02,
    share: 0.2,
  },
];

/** Inputs each benchmark runs at, so a suite has a few dozen rows like a real one. */
const SIZES = ["", "/16", "/256", "/4096"];

/** Samples of one run around `mean`, with `noise` as its spread. */
function samplesAround(next: () => number, mean: number, noise: number, count: number) {
  return Array.from({ length: count }, () => {
    // The sum of three uniforms is close enough to a bell for a demo.
    const bell = (next() + next() + next() - 1.5) / 1.5;
    // A few slow outliers, as real timings have.
    const outlier = next() < 0.04 ? 1 + next() * 0.3 : 1;
    return mean * (1 + bell * noise) * outlier;
  });
}

function makeBenchmarks(): Array<DemoBenchmark> {
  const next = random(2604);
  return SUITES.flatMap(({ suite, names, shift, share, unit }) =>
    names.flatMap((name) =>
      SIZES.map((size, sizeIndex): DemoBenchmark => {
        const base = 0.002 * 6 ** sizeIndex * (0.5 + next() * 2);
        const noise = 0.02 + next() * 0.08;
        const moved = next() < share;
        // Most benchmarks stay put; the ones that move take the suite's shift, give or take.
        const change = moved ? shift * (0.5 + next()) : (next() - 0.5) * 0.02;
        const count = 12 + Math.floor(next() * 18);
        const ops = unit === "ops";
        const before = samplesAround(next, ops ? 1 / base : base, noise, count);
        const after = samplesAround(
          next,
          ops ? 1 / (base * (1 + change)) : base * (1 + change),
          noise,
          count,
        );
        return {
          id: `${suite}/${name}${size}`,
          name: `${name}${size}`,
          suite,
          before,
          after,
          better: ops ? "higher" : "lower",
          unit: ops ? "ops" : "ms",
        };
      }),
    ),
  );
}

/** 264 benchmarks in 12 suites, main against a branch. */
export const BRANCH_BENCHMARKS: ReadonlyArray<DemoBenchmark> = makeBenchmarks();

/** One pull request's run of the codec suite, ungrouped. */
export const CODEC_BENCHMARKS: ReadonlyArray<DemoBenchmark> = BRANCH_BENCHMARKS.filter(
  (benchmark) => benchmark.suite === "codec",
);
