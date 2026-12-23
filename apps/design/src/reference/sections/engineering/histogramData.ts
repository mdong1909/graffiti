// Made-up data for the histogram demo: the threads API's request latency over the same six hours
// the lines and areas demo shows, and a week of a team's turns.
import type { HistogramSeries } from "@graffiti/charts/histogram/Histogram.tsx";

import {
  DEPLOY,
  INCIDENT,
  MINUTE,
  ROLLBACK,
  SIX_HOURS,
  latencyAt,
  random,
  shareUnder,
} from "./linesAndAreasData.ts";

/** Ten buckets a decade, from 1 ms to 10 s. */
export const REQUEST_EDGES = Array.from({ length: 41 }, (_, index) => 10 ** (index / 10));
export const REQUEST_TICKS = [1, 10, 100, 1000, 10_000];

export type RequestWindow = "six" | "deploy" | "incident";

export const REQUEST_WINDOWS = {
  six: { label: "Six hours", range: SIX_HOURS },
  deploy: { label: "Sessions 2.14", range: { from: DEPLOY.at, to: ROLLBACK.at } },
  incident: { label: "Incident", range: { from: INCIDENT.at, to: INCIDENT.until ?? INCIDENT.at } },
} as const satisfies Record<RequestWindow, { label: string; range: { from: number; to: number } }>;

/** The hour before the sessions deploy, to compare against. */
export const BEFORE_DEPLOY = { from: DEPLOY.at - 60 * MINUTE, to: DEPLOY.at };

/** Requests in each bucket, answered and failed. */
export interface RequestCounts {
  readonly ok: ReadonlyArray<number>;
  readonly failed: ReadonlyArray<number>;
}

/** Requests in each bucket over a stretch, split into answered and failed. */
export function requestCounts(range: { from: number; to: number }): RequestCounts {
  const ok = Array.from({ length: REQUEST_EDGES.length - 1 }, () => 0);
  const failed = [...ok];
  for (let at = range.from; at < range.to; at += MINUTE) {
    const { median, spread, rate, errors } = latencyAt(at);
    for (let index = 0; index < ok.length; index += 1) {
      const lowEdge = REQUEST_EDGES[index] ?? 1;
      const count =
        rate *
        (shareUnder(REQUEST_EDGES[index + 1] ?? 1, median, spread) -
          shareUnder(lowEdge, median, spread));
      // Failures gather in the slow tail, where requests time out.
      const failing = Math.min(0.9, errors * (lowEdge > 300 ? 6 : 0.5));
      ok[index] = (ok[index] ?? 0) + count * (1 - failing);
      failed[index] = (failed[index] ?? 0) + count * failing;
    }
  }
  return { ok, failed };
}

export function requestTick(ms: number): string {
  return ms >= 1000 ? `${Number((ms / 1000).toPrecision(2))} s` : `${Number(ms.toPrecision(2))} ms`;
}

/** Turn durations from one second to an hour, ten buckets a decade. */
export const TURN_EDGES = Array.from(
  { length: 37 },
  (_, index) => 1000 * 10 ** (index / 10),
).filter((edge) => edge <= 3_700_000);
export const TURN_TICKS = [1000, 10_000, 60_000, 600_000, 3_600_000];

function turnCounts(total: number, slow: number, seed: number): Array<number> {
  const rand = random(seed);
  return TURN_EDGES.slice(0, -1).map((edge, index) => {
    const next = TURN_EDGES[index + 1] ?? edge;
    const quick = shareUnder(next, 22_000, 0.8) - shareUnder(edge, 22_000, 0.8);
    const long = shareUnder(next, 240_000 * slow, 0.9) - shareUnder(edge, 240_000 * slow, 0.9);
    return Math.round(total * (0.6 * quick + 0.4 * long) * (0.85 + rand() * 0.3));
  });
}

export function turnTick(ms: number): string {
  if (ms >= 3_600_000) {
    return `${Number((ms / 3_600_000).toPrecision(2))} h`;
  }
  return ms >= 60_000
    ? `${Number((ms / 60_000).toPrecision(2))} min`
    : `${Number((ms / 1000).toPrecision(2))} s`;
}

const CLAUDE = turnCounts(2140, 1, 3);
const CODEX = turnCounts(1260, 1.3, 5);
// Failed turns, mostly long ones that hit a limit or a broken command.
const FAILED = TURN_EDGES.slice(0, -1).map((edge, index) =>
  Math.round(((CLAUDE[index] ?? 0) + (CODEX[index] ?? 0)) * (edge > 300_000 ? 0.09 : 0.015)),
);

function withoutFailed(counts: ReadonlyArray<number>): Array<number> {
  return counts.map((count, index) => {
    const all = (CLAUDE[index] ?? 0) + (CODEX[index] ?? 0);
    return Math.round(count - (FAILED[index] ?? 0) * (all > 0 ? count / all : 0));
  });
}

export const TURN_SERIES: ReadonlyArray<HistogramSeries> = [
  { id: "claude", label: "Claude Code", color: "grape", counts: withoutFailed(CLAUDE) },
  { id: "codex", label: "Codex", color: "orange", counts: withoutFailed(CODEX) },
  { id: "failed", label: "Failed", color: "red", counts: FAILED },
];
