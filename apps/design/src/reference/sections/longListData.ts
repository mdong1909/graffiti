import type { ToolColor } from "@graffiti/shared/theme/color.ts";

/**
 * Made-up rows for the long list demos, each worked out from its index, so a million of them hold
 * no memory and the server and the browser draw the same ones.
 */

/** Picks one of `values` for `index`, spread well enough not to look like a pattern. */
function pick<const Value>(
  values: readonly [Value, ...ReadonlyArray<Value>],
  index: number,
  salt: number,
): Value {
  const mixed = Math.imul(index + salt, 2_654_435_761) >>> 0;
  return values[mixed % values.length] ?? values[0];
}

const LOG_SOURCES = ["api", "worker", "queue", "cache", "auth"] as const;
const LOG_TEXTS = [
  "GET /v1/widgets 200 in 18 ms",
  "Cache hit for widget-list",
  "Queued invoice-export for FAKE-1234",
  "POST /v1/widgets 201 in 42 ms",
  "Session renewed",
  "Retrying upload, attempt 2 of 5",
  "Slow query: widgets by owner took 812 ms",
  "Connection to db.example.com reset",
] as const;
const LOG_COLORS = new Map<string, ToolColor>([
  ["Retrying upload, attempt 2 of 5", "yellow"],
  ["Slow query: widgets by owner took 812 ms", "yellow"],
  ["Connection to db.example.com reset", "red"],
]);

export interface DemoLogLine {
  readonly id: string;
  /** Milliseconds from the log's start. */
  readonly at: number;
  readonly source: string;
  readonly text: string;
  readonly color: ToolColor | "gray";
}

/** The log's line at `index`, which is negative for history before it starts. */
export function demoLogLine(index: number): DemoLogLine {
  const text = pick(LOG_TEXTS, index, 7);
  return {
    id: `log-${index}`,
    at: index * 137,
    source: pick(LOG_SOURCES, index, 3),
    text,
    color: LOG_COLORS.get(text) ?? "gray",
  };
}

const RECORD_TYPES = ["A", "AAAA", "CNAME", "TXT", "MX", "SRV", "CAA"] as const;
export type DemoRecordType = (typeof RECORD_TYPES)[number];

const HOSTS = [
  "www",
  "api",
  "mail",
  "docs",
  "status",
  "cdn",
  "shop",
  "blog",
  "auth",
  "assets",
] as const;
const PROOFS = [
  "example-site-verification=namey-mcfakerson",
  "v=spf1 include:_spf.example.com include:mail.example.net ip4:192.0.2.0/24 ip4:198.51.100.0/24 -all",
  "v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@example.com; ruf=mailto:dmarc@example.com; adkim=s; aspf=s",
  "v=DKIM1; k=rsa; p=EXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE",
] as const;

export interface DemoRecord {
  readonly id: string;
  readonly type: DemoRecordType;
  readonly name: string;
  readonly value: string;
  /** How many days ago it changed. */
  readonly changed: number;
}

export function demoRecord(index: number): DemoRecord {
  const type = pick(RECORD_TYPES, index, 11);
  const host = `${pick(HOSTS, index, 5)}-${index + 1}`;
  return {
    id: `record-${index + 1}`,
    type,
    name: `${host}.example.com`,
    value: recordValue(type, index),
    changed: (index * 7) % 900,
  };
}

function recordValue(type: DemoRecordType, index: number): string {
  const last = (index % 250) + 1;
  switch (type) {
    case "A":
      return `192.0.2.${last}`;
    case "AAAA":
      return `2001:db8::${last.toString(16)}`;
    case "CNAME":
      return `${pick(HOSTS, index, 23)}.example.net`;
    case "TXT":
      return pick(PROOFS, index, 17);
    case "MX":
      return `10 mail-${last}.example.net`;
    case "SRV":
      return `10 5 5060 sip-${last}.example.net`;
    case "CAA":
      return '0 issue "ca.example.org"';
  }
}

/** Requests a made-up service had on a day, from 0 to 1. */
export function demoLoad(row: number, day: number): number {
  const season = 0.5 + 0.35 * Math.sin((day + row * 3) / 9);
  const noise = pick([0, 0.04, 0.08, 0.12, 0.15], row * 211 + day, 29);
  return Math.min(1, Math.max(0, season + noise));
}

export const DEMO_PROBLEMS = [
  { id: "disk", label: "Disk not encrypted", color: "red" },
  { id: "client", label: "On an old client", color: "orange" },
  { id: "system", label: "System update waiting", color: "yellow" },
  { id: "silent", label: "Not seen this month", color: "blue" },
  { id: "fine", label: "Nothing wrong", color: "green" },
] as const satisfies ReadonlyArray<{ id: string; label: string; color: ToolColor }>;
