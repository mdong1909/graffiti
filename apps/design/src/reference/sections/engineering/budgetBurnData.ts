// The budget burn demo's made-up month: a threads API's errors every five minutes through December,
// read from the latency demo's six hours at the end, so its incident and the sessions deploy show
// here as there; and a weekly usage limit read hourly.
import type {
  BudgetBand,
  BudgetBurnSample,
  BudgetSample,
} from "@graffiti/charts/budget-burn/budget.ts";

import {
  HOUR,
  LATENCY_EVENTS,
  MINUTE,
  NOW,
  SIX_HOURS,
  latencyAt,
  random,
  shareUnder,
} from "./latencyHeatmapData.ts";

const DAY = 24 * HOUR;
const STEP = 5 * MINUTE;
/** A 99.9% target allows 0.1% of requests to be bad. */
const ALLOWED = 0.001;

export const SLO_WINDOW = { from: Date.UTC(2026, 11, 1), to: Date.UTC(2026, 11, 31) };
const SPAN = SLO_WINDOW.to - SLO_WINDOW.from;

export const SLO_BANDS: ReadonlyArray<BudgetBand> = [
  {
    id: "p1",
    from: SLO_WINDOW.from + 6 * DAY + 9 * HOUR,
    to: SLO_WINDOW.from + 6 * DAY + 12 * HOUR,
    title: "Queue backlog in sessions",
    color: "red",
  },
  {
    id: "p2",
    from: SLO_WINDOW.from + 11 * DAY + 14 * HOUR,
    to: SLO_WINDOW.from + 12 * DAY,
    title: "Retries after hosts 1.7",
    color: "orange",
  },
  {
    id: "d2",
    from: LATENCY_EVENTS.deploy.at,
    to: LATENCY_EVENTS.rollback.at,
    title: `${LATENCY_EVENTS.deploy.title}, until its rollback`,
    color: "orange",
  },
  {
    id: "i1",
    from: LATENCY_EVENTS.incident.at,
    to: LATENCY_EVENTS.incident.until,
    title: LATENCY_EVENTS.incident.title,
    color: "red",
  },
];

/** The share of requests that were bad at a moment: errors, or slower than half a second. */
function badShare(at: number): number {
  if (at >= SIX_HOURS.from) {
    const { errors, median, spread } = latencyAt(at + STEP / 2);
    return errors + (1 - errors) * (1 - shareUnder(500, median, spread));
  }
  const day = (at % DAY) / DAY;
  let rate =
    0.00122 *
    (0.8 + 0.4 * Math.sin(day * Math.PI * 2)) *
    (0.6 + 0.8 * random(Math.floor(at / STEP))());
  const [backlog, retries] = SLO_BANDS;
  if (backlog && at >= backlog.from && at < backlog.to) {
    rate = Math.max(
      rate,
      0.024 * Math.sin((Math.PI * (at - backlog.from)) / (backlog.to - backlog.from)),
    );
  }
  if (retries && at >= retries.from && at < retries.to) {
    rate = Math.max(rate, 0.0034);
  }
  return rate;
}

function buildSlo() {
  const burns: Array<number> = [];
  for (let at = SLO_WINDOW.from; at < NOW; at += STEP) {
    burns.push(badShare(at) / ALLOWED);
  }
  const prefix = [0];
  for (const burn of burns) {
    prefix.push((prefix.at(-1) ?? 0) + burn);
  }
  const rolling = (index: number, steps: number) => {
    const start = Math.max(0, index + 1 - steps);
    return ((prefix[index + 1] ?? 0) - (prefix[start] ?? 0)) / (index + 1 - start);
  };
  const samples: Array<BudgetSample> = burns.map((_, index) => ({
    at: SLO_WINDOW.from + index * STEP,
    value: 1 - ((prefix[index + 1] ?? 0) * STEP) / SPAN,
  }));
  const burn: Array<BudgetBurnSample> = burns.map((_, index) => ({
    at: SLO_WINDOW.from + index * STEP,
    hour: rolling(index, 12),
    sixHours: rolling(index, 72),
  }));
  const week = burns.slice(-7 * 288);
  const weekBurn = week.reduce((sum, each) => sum + each, 0) / Math.max(1, week.length);
  return { samples, burn, slope: -weekBurn / SPAN };
}

const SLO = buildSlo();
export const SLO_SAMPLES = SLO.samples;
export const SLO_BURN = SLO.burn;
/** How fast the budget goes at this week's average burn. */
export const SLO_SLOPE = SLO.slope;

/** When the weekly limit resets. */
export const LIMIT_RESETS = NOW + 2 * DAY + 6 * HOUR;
export const LIMIT_WINDOW = { from: LIMIT_RESETS - 7 * DAY, to: LIMIT_RESETS };

function buildUsage(): Array<BudgetSample> {
  const next = random(41);
  const raw: Array<BudgetSample> = [];
  let used = 0;
  for (let at = LIMIT_WINDOW.from; at <= NOW; at += HOUR) {
    raw.push({ at, value: used });
    const hour = new Date(at).getUTCHours();
    used += (hour >= 7 && hour < 19 ? 1 : 0.12) * (0.4 + next());
  }
  const scale = 0.74 / Math.max(1, used);
  return raw.map((point) => ({ at: point.at, value: point.value * scale }));
}

export const USAGE_SAMPLES = buildUsage();
/** How fast the limit goes at the last two days' pace. */
export const USAGE_SLOPE =
  ((USAGE_SAMPLES.at(-1)?.value ?? 0) - (USAGE_SAMPLES.at(-49)?.value ?? 0)) / (48 * HOUR);
