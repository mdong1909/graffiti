import type { ChartColor } from "@graffiti/charts/core/paint.ts";
import type { LogLevel, LogLine, LogLines } from "@graffiti/charts/log-viewer/LogViewer.tsx";

// Made-up output from a made-up threads Worker: each line is made from its index, so two million
// cost nothing until they're on screen.

/** When the demo's newest line was written: 3 PM UTC on December 16, 2026. */
const END = Date.UTC(2026, 11, 16, 15);
/** Milliseconds between lines, on average. */
const SPACING = 120;

/** How many lines the demo opens with. */
export const LOG_TOTAL = 2_000_000;

/** The sources lines come from, each in its own color under Color by source. */
export const LOG_SOURCES = {
  worker: "grape",
  fate: "indigo",
  d1: "orange",
  r2: "blue",
  kv: "teal",
  room: "violet",
} as const satisfies Readonly<Record<string, ChartColor>>;
const SOURCE_NAMES = Object.keys(LOG_SOURCES);

/** One request's spans, written near the end of the log, a line each. */
const REQUEST_SPANS: ReadonlyArray<{
  id: string;
  name: string;
  source: string;
  ms: number;
  error?: string;
}> = [
  { id: "s01", name: "GET /threads/:thread", source: "worker", ms: 412 },
  { id: "s02", name: "Access check", source: "worker", ms: 18 },
  { id: "s03", name: "fate ThreadPage", source: "fate", ms: 301 },
  { id: "s04", name: "select thread", source: "d1", ms: 22 },
  { id: "s05", name: "select messages", source: "d1", ms: 188 },
  { id: "s06", name: "get attachments", source: "r2", ms: 64 },
  { id: "s07", name: "read session", source: "kv", ms: 6 },
  { id: "s08", name: "room subscribe", source: "room", ms: 9, error: "socket closed" },
  { id: "s09", name: "fate Viewer", source: "fate", ms: 41 },
  { id: "s10", name: "render page", source: "worker", ms: 52 },
];
const REQUEST_AT = 900;

const WORDS = ["th_8f2c", "th_31aa", "h_dl9", "h_m4q", "ThreadPage", "Viewer", "Usage"];
const TEMPLATES: Record<LogLevel, ReadonlyArray<string>> = {
  debug: [
    "cache hit {w}",
    "fate view {w} resolved",
    "socket ping {n} ms",
    "room {w} subscribers {n}",
  ],
  info: [
    "GET /threads/{w} 200 {n} ms",
    "POST /fate 200 {n} ms",
    "turn started on {w}",
    "step done {n} ms",
    'step {"thread":"{w}","tool":"bash","cwd":"/work/{w}","exit":0,"ms":{n},"cmd":"aube run test --filter @graffiti/ui --reporter dot"}',
  ],
  warn: ["slow query {n} ms", "retrying host relay", "context at {n}%"],
  error: [
    "host relay 503",
    "tool call timed out after {n} ms",
    'step {"thread":"{w}","tool":"bash","exit":1,"stderr":"Error: connect ECONNREFUSED 127.0.0.1:{n} at TCPConnectWrap.afterConnect"}',
  ],
};
/** Errors come in bursts, as they do: shares of the first two million lines. */
const BURSTS: ReadonlyArray<readonly [number, number]> = [
  [0.21, 0.215],
  [0.58, 0.59],
  [0.931, 0.933],
];

/** A number from 0 to 1 for an index and a salt, the same every time. */
function hash(index: number, salt: number): number {
  let x = (index * 2_654_435_761 + salt * 40_503) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7f_eb_35_2d);
  x = Math.imul(x ^ (x >>> 15), 0x84_6c_a6_8b);
  x ^= x >>> 16;
  return (x >>> 0) / 4_294_967_296;
}

function requestSpan(index: number) {
  const at = index - (LOG_TOTAL - REQUEST_AT);
  return at >= 0 ? REQUEST_SPANS[at] : undefined;
}

/** A line's level alone, cheap enough to read for every line when narrowing. */
function levelAt(index: number): LogLevel {
  const span = requestSpan(index);
  if (span) {
    return span.error ? "error" : span.ms > 150 ? "warn" : "info";
  }
  const share = index / LOG_TOTAL;
  const burst = BURSTS.some(([from, to]) => share >= from && share < to);
  const roll = hash(index, 1);
  return roll < 0.22
    ? "debug"
    : roll < (burst ? 0.8 : 0.975)
      ? "info"
      : roll < (burst ? 0.9 : 0.9985)
        ? "warn"
        : "error";
}

function lineAt(index: number): LogLine {
  const at = END - (LOG_TOTAL - index) * SPACING + Math.floor(hash(index, 2) * (SPACING - 1));
  const request = `req_${Math.floor(hash(index, 7) * 0xff_ff_ff).toString(16)}`;
  const span = requestSpan(index);
  if (span) {
    return {
      at,
      level: levelAt(index),
      source: span.source,
      text: `${span.name} ${span.error ?? `${span.ms} ms`}`,
      span: { id: span.id, name: span.name },
      fields: [{ label: "Request", value: "req_4bf92f" }],
    };
  }
  const level = levelAt(index);
  const templates = TEMPLATES[level];
  const template = templates[Math.floor(hash(index, 3) * templates.length)] ?? "";
  return {
    at,
    level,
    source: SOURCE_NAMES[Math.floor(hash(index, 4) * SOURCE_NAMES.length)] ?? "worker",
    text: template
      .replaceAll("{n}", String(Math.round(4 + hash(index, 5) * 900)))
      .replaceAll("{w}", WORDS[Math.floor(hash(index, 6) * WORDS.length)] ?? ""),
    fields: [{ label: "Request", value: request }],
  };
}

/** The first `count` lines of the made-up Worker's output, made as they're read. */
export function workerLog(count: number): LogLines {
  return {
    length: count,
    at: (index) => (index >= 0 && index < count ? lineAt(index) : undefined),
    levelAt,
  };
}

/** The line where a span of the made-up request was written, for a linked chart. */
export function requestSpanLine(span: string): number | null {
  const at = REQUEST_SPANS.findIndex((each) => each.id === span);
  return at === -1 ? null : LOG_TOTAL - REQUEST_AT + at;
}

/** A deploy's few dozen lines, as a plain array. */
export const DEPLOY_LOG: ReadonlyArray<LogLine> = (() => {
  const start = END - 4 * 60_000;
  const steps: ReadonlyArray<readonly [LogLevel, string]> = [
    ["info", "deploy threads 4.19 started by Rosa Diaz"],
    ["debug", "resolved 412 packages in 1.8 s"],
    ["info", "built worker bundle 1.42 MB"],
    ["info", "uploading 18 assets"],
    ["warn", "asset avatars/fallback.png is 2.1 MB, over the 1 MB budget"],
    ["info", "uploaded 18 assets in 3.2 s"],
    ["info", "migrating D1 threads: 2 migrations"],
    ["debug", "0042_thread_pins.sql applied in 41 ms"],
    ["debug", "0043_thread_labels.sql applied in 12 ms"],
    ["info", "rolling out to 1% of traffic"],
    ["warn", "p99 rose to 842 ms in eu-17 during rollout"],
    ["info", "p99 back under 400 ms"],
    ["info", "rolling out to 25% of traffic"],
    ["error", "health check failed in ap-33: connect ECONNREFUSED 10.0.4.12:8787"],
    ["info", "health check passed in ap-33 on retry"],
    ["info", "rolling out to 100% of traffic"],
    ["info", "deploy threads 4.19 finished in 3m 12s"],
  ];
  return steps.map(([level, text], index) => ({
    at: start + index * 11_000 + Math.floor(hash(index, 9) * 900),
    level,
    text,
    source: index < 6 ? "build" : index < 9 ? "d1" : "rollout",
  }));
})();
