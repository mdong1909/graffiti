// Made-up metrics for the correlation matrix demo: a week of the ledger API sampled every five
// minutes, driven by daily load, three slow-database incidents, and a cache that sometimes runs
// cold; and 1,200 builds of a made-up monorepo. Seeded, so the server and the browser agree.
import type { CorrelationMetric } from "@graffiti/charts/correlation-matrix/CorrelationMatrix.tsx";

import { HOUR, MINUTE, NOW, random } from "./percentileBandsData.ts";

const DAY = 24 * HOUR;
const STEP = 5 * MINUTE;

/** When each of the week's samples was taken. */
export const WEEK_TIMES: ReadonlyArray<number> = Array.from(
  { length: (7 * DAY) / STEP },
  (_, index) => NOW - 7 * DAY + index * STEP,
);

/** The slow-database incidents, as spans of the week. */
export const DB_INCIDENTS: ReadonlyArray<{ readonly from: number; readonly to: number }> = [
  { from: NOW - 6 * DAY + 14 * HOUR, to: NOW - 6 * DAY + 15 * HOUR + 30 * MINUTE },
  { from: NOW - 3 * DAY + 10 * HOUR, to: NOW - 3 * DAY + 11 * HOUR },
  { from: NOW - 20 * HOUR, to: NOW - 18 * HOUR },
];

/** Whether a sample falls in one of the incidents. */
export function duringIncident(at: number): boolean {
  return DB_INCIDENTS.some((incident) => at >= incident.from && at < incident.to);
}

/** Whether a sample falls on a Saturday or Sunday, in UTC. */
export function onWeekend(at: number): boolean {
  const day = new Date(at).getUTCDay();
  return day === 0 || day === 6;
}

const round = (value: number, digits = 0) => Number(value.toFixed(digits));

const ms = (value: number) => `${round(value)} ms`;
const percent = (value: number) => `${round(value, 1)}%`;
const perSecond = (value: number) => `${round(value)}/s`;

/** The ledger API's twelve metrics over the week. */
export function ledgerMetrics(): ReadonlyArray<CorrelationMetric> {
  const rand = random(1207);
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
  const n = WEEK_TIMES.length;
  const columns = Array.from({ length: 12 }, () => new Float64Array(n));
  let cold = 0;
  let memory = 52;
  WEEK_TIMES.forEach((at, index) => {
    const hour = (at % DAY) / HOUR;
    const weekend = onWeekend(at) ? 0.6 : 1;
    const load = Math.max(
      0.05,
      (0.45 + 0.4 * Math.sin(((hour - 9) / 24) * 2 * Math.PI)) * weekend + 0.05 * normal(),
    );
    const slow = duringIncident(at) ? 0.7 + 0.3 * rand() : Math.max(0, 0.04 * normal());
    cold = Math.max(0, Math.min(1, cold * 0.97 + (rand() < 0.01 ? 0.6 : 0) + 0.02 * normal()));
    memory = memory > 84 || rand() < 0.002 ? 48 : memory + 0.02 + 0.03 * load;
    const requests = 1400 * load + 40 * normal();
    const values = [
      requests,
      0.62 * requests + 30 * normal(),
      18 + 58 * load + 12 * slow + 3 * normal(),
      memory + normal(),
      3 + 14 * load * load + 1.5 * normal(),
      28 + 12 * load + 30 * slow + 2 * normal(),
      110 + 90 * load + 420 * slow + 160 * cold + 18 * normal(),
      Math.max(0, 0.08 + 1.8 * slow + 0.25 * cold + 0.05 * normal()),
      3200 * load * (1 + 0.9 * cold) + 90 * normal(),
      14 + 70 * slow + 6 * load + 1.5 * normal(),
      95 - 24 * cold + 0.8 * normal(),
      Math.max(0, 60 * slow + 12 * load * load + 2 * normal()),
    ];
    values.forEach((value, metric) => {
      const column = columns[metric];
      if (column) {
        column[index] = Math.max(0, value);
      }
    });
  });
  const names: ReadonlyArray<readonly [string, string, (value: number) => string]> = [
    ["requests", "Requests", perSecond],
    ["connections", "Connections", (value) => `${round(value)}`],
    ["cpu", "CPU", percent],
    ["memory", "Memory", percent],
    ["gc", "GC pauses", ms],
    ["p50", "p50 latency", ms],
    ["p99", "p99 latency", ms],
    ["errors", "Error rate", (value) => `${round(value, 2)}%`],
    ["queries", "DB queries", perSecond],
    ["db-p99", "DB p99", ms],
    ["cache", "Cache hits", percent],
    ["queue", "Queue depth", (value) => `${round(value)}`],
  ];
  return names.map(([id, label, format], metric) => ({
    id,
    label,
    values: columns[metric] ?? new Float64Array(n),
    format,
  }));
}

/** When each of the 1,200 builds started, over two weeks. */
export const BUILD_TIMES: ReadonlyArray<number> = Array.from(
  { length: 1200 },
  (_, index) => NOW - 14 * DAY + index * ((14 * DAY) / 1200),
);

/** Six measures of each build of a made-up monorepo. */
export function buildMetrics(): ReadonlyArray<CorrelationMetric> {
  const rand = random(88);
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
  const n = BUILD_TIMES.length;
  const columns = Array.from({ length: 6 }, () => new Float64Array(n));
  for (let index = 0; index < n; index += 1) {
    const lines = Math.round(Math.exp(4.4 + normal()));
    const tests = 400 + 0.8 * Math.min(lines, 8000) + 120 * normal();
    const misses = Math.max(0, 0.15 + 0.08 * Math.log(lines) + 0.1 * normal());
    const queue = Math.max(0, 2 + 3 * rand() ** 3 * 10);
    const retries = Math.max(0, Math.round(0.4 + tests / 1500 + normal()));
    const minutes = 4 + tests / 220 + 14 * misses + 1.8 * retries + 1.2 * normal();
    [minutes, lines, tests, misses * 100, queue, retries].forEach((value, metric) => {
      const column = columns[metric];
      if (column) {
        column[index] = value;
      }
    });
  }
  return [
    {
      id: "minutes",
      label: "Build minutes",
      values: columns[0] ?? [],
      format: (v) => `${round(v, 1)} min`,
    },
    { id: "lines", label: "Changed lines", values: columns[1] ?? [], format: (v) => `${round(v)}` },
    { id: "tests", label: "Tests run", values: columns[2] ?? [], format: (v) => `${round(v)}` },
    {
      id: "misses",
      label: "Cache misses",
      values: columns[3] ?? [],
      format: (v) => `${round(v)}%`,
    },
    {
      id: "queue",
      label: "Queue minutes",
      values: columns[4] ?? [],
      format: (v) => `${round(v, 1)} min`,
    },
    {
      id: "retries",
      label: "Flaky retries",
      values: columns[5] ?? [],
      format: (v) => `${round(v)}`,
    },
  ];
}
