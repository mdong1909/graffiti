// The made-up world the latency heatmap and budget burn demos read: six hours of a threads API's
// requests, with a deploy that widened its slow tail until a rollback, and an incident that slowed
// everything. Times are fixed, so the server and the browser draw the same.
import { logBuckets } from "@graffiti/charts/latency-heatmap/heatmap.ts";
import type { LatencyColumn } from "@graffiti/charts/latency-heatmap/heatmap.ts";

/** The demos' "now": 3 PM UTC on December 16, 2026. */
export const NOW = Date.UTC(2026, 11, 16, 15, 0);
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const SIX_HOURS = { from: NOW - 6 * HOUR, to: NOW };

/** A seeded random number generator (mulberry32), so made-up data is the same on every load. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** What happened in the six hours that the latency shows. */
export const LATENCY_EVENTS = {
  deploy: { at: NOW - 4 * HOUR - 10 * MINUTE, title: "sessions 2.14" },
  rollback: { at: NOW - 3 * HOUR - 20 * MINUTE, title: "sessions 2.13" },
  incident: {
    at: NOW - 1 * HOUR - 45 * MINUTE,
    until: NOW - 1 * HOUR - 5 * MINUTE,
    title: "Slow reads from storage",
  },
} as const;

/**
 * How long the threads API's requests took at a moment, as a log-normal: half finish within
 * `median` ms, and `spread` says how far the slow tail reaches.
 */
export function latencyAt(at: number) {
  const hour = (at - SIX_HOURS.from) / HOUR;
  const wobble = 1 + 0.08 * Math.sin(hour * 2.1) + 0.05 * Math.sin(hour * 5.3 + 1);
  let median = 42 * wobble;
  let spread = 0.62;
  let errors = 0.0006;
  const { deploy, rollback, incident } = LATENCY_EVENTS;
  if (at >= deploy.at && at < rollback.at) {
    spread = 0.95;
    errors = 0.004;
  }
  if (at >= incident.at && at < incident.until) {
    const into = (at - incident.at) / (incident.until - incident.at);
    const shape = Math.sin(Math.PI * Math.min(1, into * 1.4));
    median *= 1 + 2.4 * shape;
    spread += 0.25 * shape;
    errors = 0.002 + 0.03 * shape;
  }
  const rate = 1800 * (1 + 0.15 * Math.sin(hour * 0.9));
  return { median, spread, rate, errors };
}

/** The share of a log-normal under `ms`: the normal CDF of its log, through an erf approximation. */
export function shareUnder(ms: number, median: number, spread: number): number {
  const x = Math.log(ms / median) / (spread * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + Math.sign(x) * erf);
}

/** Buckets from 1 ms to 10 s, eight to each power of ten. */
export const LATENCY_BOUNDS = logBuckets(1, 10_000, 8);

/** One column a minute over the six hours: how many requests landed in each bucket. */
export const LATENCY_COLUMNS: ReadonlyArray<LatencyColumn> = Array.from(
  { length: (SIX_HOURS.to - SIX_HOURS.from) / MINUTE },
  (_, index) => {
    const at = SIX_HOURS.from + index * MINUTE;
    const { median, spread, rate } = latencyAt(at);
    const noise = random(index * 17 + 5);
    return {
      at,
      counts: LATENCY_BOUNDS.slice(0, -1).map((low, bucket) => {
        const high = LATENCY_BOUNDS[bucket + 1] ?? low;
        const share = shareUnder(high, median, spread) - shareUnder(low, median, spread);
        return Math.max(0, Math.round(rate * share * (0.85 + noise() * 0.3)));
      }),
    };
  },
);
