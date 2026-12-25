// Made-up data for the lines and areas demo, and the six hours of events and latency the histogram
// demo reads too. Times are fixed, so the server and the browser draw the same.
import type {
  LineSeries,
  TimeMarker,
  TimeNote,
} from "@graffiti/charts/lines-and-areas/LinesAndAreas.tsx";
import {
  ArrowCounterClockwiseIcon,
  BellIcon,
  FlagIcon,
  RocketLaunchIcon,
  SirenIcon,
} from "@phosphor-icons/react";

/** The demos' "now": 3 PM UTC on December 16, 2026. */
export const NOW = Date.UTC(2026, 11, 16, 15, 0);
export const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The six hours the time demos show. */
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

type EventKind = "deploy" | "rollback" | "incident" | "alert" | "flag";

const EVENT_LOOK = {
  deploy: { icon: RocketLaunchIcon, color: "blue" },
  rollback: { icon: ArrowCounterClockwiseIcon, color: "orange" },
  incident: { icon: SirenIcon, color: "red" },
  alert: { icon: BellIcon, color: "yellow" },
  flag: { icon: FlagIcon, color: "teal" },
} as const;

/** What happened in the six hours: a deploy that slowed the slowest requests, and an incident. */
export const SERVICE_EVENTS: ReadonlyArray<TimeMarker & { readonly kind: EventKind }> = (
  [
    ["d1", "deploy", 5 * 60 + 32, 0, "threads 4.18", "Rosa Diaz"],
    ["f1", "flag", 5 * 60 + 5, 0, "Streaming deltas at 25%", "Kim Lee"],
    ["d2", "deploy", 4 * 60 + 10, 0, "sessions 2.14", "Ana Ruiz"],
    ["a1", "alert", 3 * 60 + 58, 3 * 60 + 18, "p99 over 800 ms", "Pager"],
    ["r1", "rollback", 3 * 60 + 20, 0, "sessions 2.13", "Ana Ruiz"],
    ["d3", "deploy", 2 * 60 + 40, 0, "hosts 1.9", "Sam Okafor"],
    ["i1", "incident", 60 + 45, 60 + 5, "Slow reads from storage", "Lena Park"],
    ["a2", "alert", 60 + 41, 60 + 2, "Error rate over 1%", "Pager"],
    ["a3", "alert", 60 + 38, 60 + 10, "Fast budget burn", "Pager"],
    ["d4", "deploy", 38, 0, "threads 4.19", "Rosa Diaz"],
    ["f2", "flag", 22, 0, "Streaming deltas at 100%", "Kim Lee"],
  ] as const
).map(([id, kind, ago, endedAgo, title, by]) => ({
  id,
  kind,
  at: NOW - ago * MINUTE,
  until: endedAgo > 0 ? NOW - endedAgo * MINUTE : undefined,
  title,
  by,
  ...EVENT_LOOK[kind],
}));

function event(id: string): TimeMarker {
  const found = SERVICE_EVENTS.find((each) => each.id === id);
  if (!found) {
    throw new Error(`No event ${id}`);
  }
  return found;
}

/** The sessions deploy, its rollback, and the storage incident, which the latency follows. */
export const DEPLOY = event("d2");
export const ROLLBACK = event("r1");
export const INCIDENT = event("i1");

/** How the threads API's requests went at a moment. */
export interface RequestLatency {
  readonly median: number;
  readonly spread: number;
  /** Requests a second. */
  readonly rate: number;
  /** The share that failed. */
  readonly errors: number;
}

/**
 * How long the threads API's requests took at a moment, as a log-normal: half finish within
 * `median` ms, and `spread` says how far the slow tail reaches. The sessions deploy widened the
 * tail until its rollback; the storage incident slowed everything.
 */
export function latencyAt(at: number): RequestLatency {
  const hour = (at - SIX_HOURS.from) / HOUR;
  const wobble = 1 + 0.08 * Math.sin(hour * 2.1) + 0.05 * Math.sin(hour * 5.3 + 1);
  let median = 42 * wobble;
  let spread = 0.62;
  let errors = 0.0006;
  if (at >= DEPLOY.at && at < ROLLBACK.at) {
    spread = 0.95;
    errors = 0.004;
  }
  const until = INCIDENT.until ?? INCIDENT.at;
  if (at >= INCIDENT.at && at < until) {
    const into = (at - INCIDENT.at) / (until - INCIDENT.at);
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

/** The threads API's requests a second by status class, one point a minute. */
export function requestsByStatus(): ReadonlyArray<LineSeries> {
  const points = Math.round((SIX_HOURS.to - SIX_HOURS.from) / MINUTE);
  const rand = random(41);
  const ok: Array<number> = [];
  const redirect: Array<number> = [];
  const client: Array<number> = [];
  const server: Array<number> = [];
  for (let index = 0; index < points; index += 1) {
    const { rate, errors } = latencyAt(SIX_HOURS.from + index * MINUTE);
    const total = rate * (0.96 + rand() * 0.08);
    const failed = total * errors * 1.4;
    const refused = total * (0.018 + rand() * 0.006);
    server.push(failed);
    client.push(refused);
    redirect.push(total * 0.05);
    ok.push(total - failed - refused - total * 0.05);
  }
  return [
    { id: "2xx", label: "2xx", color: "ok", values: ok },
    { id: "3xx", label: "3xx", color: { color: "gray" }, values: redirect },
    { id: "4xx", label: "4xx", color: { color: "yellow" }, values: client },
    { id: "5xx", label: "5xx", color: "error", values: server },
  ];
}

/** A team's tokens every five minutes by kind, cached reads dwarfing the rest. */
export function tokensByKind(): ReadonlyArray<LineSeries> {
  const step = 5 * MINUTE;
  const points = Math.round((SIX_HOURS.to - SIX_HOURS.from) / step);
  const rand = random(77);
  const input: Array<number> = [];
  const cached: Array<number> = [];
  const output: Array<number> = [];
  for (let index = 0; index < points; index += 1) {
    const hour = index / 12;
    const busy = 0.55 + 0.45 * Math.sin(hour * 1.1 + 0.4) ** 2 + rand() * 0.15;
    input.push(busy * 180_000 * (0.8 + rand() * 0.4));
    cached.push(busy * 1_400_000 * (0.85 + rand() * 0.3));
    output.push(busy * 42_000 * (0.8 + rand() * 0.4));
  }
  return [
    { id: "input", label: "Input", color: { color: "grape" }, values: input },
    { id: "cached", label: "Cached", color: { color: "blue" }, values: cached },
    { id: "output", label: "Output", color: { color: "orange" }, values: output },
  ];
}

/** How hard a laptop worked every five minutes, which slept for a while in the middle. */
export function laptopUse(): ReadonlyArray<LineSeries> {
  const points = Math.round((SIX_HOURS.to - SIX_HOURS.from) / (5 * MINUTE));
  const wave = (base: number, swing: number, pace: number) =>
    Array.from({ length: points }, (_, index) =>
      index > 30 && index < 44 ? null : base + swing * Math.sin(index / pace) ** 2,
    );
  return [
    { id: "cpu", label: "CPU", color: { color: "blue" }, values: wave(8, 62, 5) },
    { id: "memory", label: "Memory", color: { color: "grape" }, values: wave(34, 18, 11) },
  ];
}

export const TOKEN_NOTES: ReadonlyArray<TimeNote> = [
  { id: "compacted", at: SIX_HOURS.from + 74 * MINUTE, label: "Context compacted on 6 threads" },
  { id: "workers", at: SIX_HOURS.from + 262 * MINUTE, label: "Coordinator started 9 workers" },
];
