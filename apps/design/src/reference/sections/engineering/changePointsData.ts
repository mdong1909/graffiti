// Made-up benchmark history for the change points demo: 160 commits to an invented engine over
// six weeks, with a router change that slowed two benchmarks, a codec rewrite that sped one up,
// and a queue change that cost throughput. Every number comes from a seeded random.
import type {
  ChangePointCommit,
  ChangePointRun,
} from "@graffiti/charts/change-points/ChangePoints.tsx";

import { random } from "./linesAndAreasData.ts";

/** When the latest commit landed: 3 PM UTC on December 16, 2026. */
const NOW = Date.UTC(2026, 11, 16, 15);
const HOUR = 3_600_000;

const AUTHORS = [
  "Rosa Diaz",
  "Sam Okafor",
  "Mei Tanaka",
  "Jonas Berg",
  "Priya Nair",
  "Leo Martins",
];

const TITLES = [
  "Cache compiled route tables",
  "Split the tokenizer’s hot loop",
  "Retry flaky storage tests",
  "Bump the allocator",
  "Inline small string checks",
  "Move queue metrics behind a flag",
  "Document the codec’s wire format",
  "Reuse buffers in the decoder",
  "Tidy scheduler logging",
  "Pin the benchmark machine’s governor",
  "Add fuzzing for the parser",
  "Handle empty batches in the queue",
];

/** The commits where the demo's levels move, and what each did. */
export const ROUTER_CHANGE = 62;
export const QUEUE_CHANGE = 98;
export const CODEC_CHANGE = 121;
/** Commits CI didn't benchmark while its runners were down. */
const SKIPPED = new Set([40, 41, 42]);

function makeCommits(): Array<ChangePointCommit> {
  const next = random(1609);
  const hex = () => Math.floor(next() * 16).toString(16);
  let at = NOW;
  const commits = Array.from({ length: 160 }, (_, index): ChangePointCommit => {
    const title =
      index === ROUTER_CHANGE
        ? "Match route params with a trie"
        : index === QUEUE_CHANGE
          ? "Lock the queue on every push"
          : index === CODEC_CHANGE
            ? "Decode varints eight bytes at a time"
            : (TITLES[Math.floor(next() * TITLES.length)] ?? "");
    return {
      id: Array.from({ length: 40 }, hex).join(""),
      title,
      author: { name: AUTHORS[Math.floor(next() * AUTHORS.length)] ?? "" },
      at: 0,
    };
  });
  // Newest last, a few hours apart.
  for (let index = commits.length - 1; index >= 0; index -= 1) {
    const commit = commits[index];
    if (commit) {
      commits[index] = { ...commit, at };
    }
    at -= (2 + next() * 8) * HOUR;
  }
  return commits;
}

export const COMMITS: ReadonlyArray<ChangePointCommit> = makeCommits();

/** Five runs a commit around a level that steps at `steps`, summed up as their median and range. */
function history(
  seed: number,
  level: number,
  noise: number,
  steps: Readonly<Record<number, number>>,
): Array<ChangePointRun | null> {
  const next = random(seed);
  let current = level;
  return COMMITS.map((_, index) => {
    current *= 1 + (steps[index] ?? 0);
    // A slow drift, as machines and dependencies change.
    const drift = 1 + Math.sin(index / 23) * noise * 0.6;
    const runs = Array.from(
      { length: 5 },
      () => current * drift * (1 + (next() + next() - 1) * noise),
    ).sort((a, b) => a - b);
    return SKIPPED.has(index)
      ? null
      : { value: runs[2] ?? current, low: runs[0] ?? current, high: runs[4] ?? current };
  });
}

export const PARSE_JSON = history(11, 0.42, 0.015, {
  [ROUTER_CHANGE]: 0.14,
  [CODEC_CHANGE]: -0.09,
});
export const ROUTE_MATCHING = history(12, 0.18, 0.02, { [ROUTER_CHANGE]: 0.21 });
export const DECODE_LARGE = history(13, 1.6, 0.012, { [CODEC_CHANGE]: -0.19 });
export const PUSH_POP = history(14, 4_200_000, 0.015, { [QUEUE_CHANGE]: -0.08 });
/** A noisier benchmark, a cold start, that improved once. */
export const COLD_START = history(15, 38, 0.04, { 74: -0.16 });
