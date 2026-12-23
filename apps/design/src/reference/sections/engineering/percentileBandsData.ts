// The made-up latency the percentile bands and scatter demos read: six hours of a service whose
// sessions deploy widened the slow tail until its rollback, and a storage incident that slowed
// everything. Times are fixed, so the server and the browser draw the same.

/** The demos' "now": 3 PM UTC on December 16, 2026. */
export const NOW = Date.UTC(2026, 11, 16, 15, 0);
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

/** The six hours the demos show. */
export const SIX_HOURS = { from: NOW - 6 * HOUR, to: NOW } as const;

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

export interface LatencyEvent {
  readonly id: string;
  readonly kind: "deploy" | "rollback" | "incident";
  readonly at: number;
  readonly until?: number;
  readonly title: string;
}

/** What happened in the six hours. */
export const LATENCY_EVENTS: ReadonlyArray<LatencyEvent> = [
  { id: "d1", kind: "deploy", at: NOW - 5 * HOUR - 32 * MINUTE, title: "threads 4.18" },
  { id: "d2", kind: "deploy", at: NOW - 4 * HOUR - 10 * MINUTE, title: "sessions 2.14" },
  { id: "r1", kind: "rollback", at: NOW - 3 * HOUR - 20 * MINUTE, title: "sessions 2.13" },
  { id: "d3", kind: "deploy", at: NOW - 2 * HOUR - 40 * MINUTE, title: "hosts 1.9" },
  {
    id: "i1",
    kind: "incident",
    at: NOW - 1 * HOUR - 45 * MINUTE,
    until: NOW - 1 * HOUR - 5 * MINUTE,
    title: "Slow reads from storage",
  },
  { id: "d4", kind: "deploy", at: NOW - 38 * MINUTE, title: "threads 4.19" },
];

const eventAt = (id: string) => LATENCY_EVENTS.find((event) => event.id === id);

/**
 * How long requests took at a moment, as a log-normal: half finish within `median` ms, and
 * `spread` says how far the slow tail reaches.
 */
export function latencyAt(at: number) {
  const hour = (at - SIX_HOURS.from) / HOUR;
  const wobble = 1 + 0.08 * Math.sin(hour * 2.1) + 0.05 * Math.sin(hour * 5.3 + 1);
  let median = 42 * wobble;
  let spread = 0.62;
  let errors = 0.0006;
  if (at >= (eventAt("d2")?.at ?? 0) && at < (eventAt("r1")?.at ?? 0)) {
    spread = 0.95;
    errors = 0.004;
  }
  const incident = eventAt("i1");
  if (incident && at >= incident.at && at < (incident.until ?? incident.at)) {
    const into = (at - incident.at) / ((incident.until ?? at) - incident.at);
    const shape = Math.sin(Math.PI * Math.min(1, into * 1.4));
    median *= 1 + 2.4 * shape;
    spread += 0.25 * shape;
    errors = 0.002 + 0.03 * shape;
  }
  return { median, spread, errors };
}

/** The z-scores of the percentiles the demos show. */
const PERCENTILE_Z = { p50: 0, p90: 1.2816, p99: 2.3263 } as const;

/** The latency at `z` standard deviations up the log-normal at `at`, with a little noise. */
function percentileAt(at: number, z: number, seed: number): number {
  const { median, spread } = latencyAt(at);
  const jitter = 1 + (random(Math.floor(at / MINUTE) * 31 + seed)() - 0.5) * 0.12;
  return median * Math.exp(spread * z) * jitter;
}

/** One sample a minute across the six hours. */
export const LATENCY_SAMPLES = Array.from(
  { length: (SIX_HOURS.to - SIX_HOURS.from) / MINUTE + 1 },
  (_, index) => {
    const at = SIX_HOURS.from + index * MINUTE;
    return {
      at,
      p50: percentileAt(at, PERCENTILE_Z.p50, 1),
      p90: percentileAt(at, PERCENTILE_Z.p90, 2),
      p99: percentileAt(at, PERCENTILE_Z.p99, 3),
    };
  },
);
