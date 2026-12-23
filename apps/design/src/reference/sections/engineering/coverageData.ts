import type { CoverageLine } from "@graffiti/charts/code-coverage/coverage.ts";

import { random } from "./linesAndAreasData.ts";

/** A made-up source file: settling a payments ledger. */
export const SETTLE_PATH = "relay/src/ledger/settle.ts";

export const SETTLE_SOURCE = `import { roundHalfEven } from "../money/round.ts";
import type { Entry, Ledger, Settlement } from "./types.ts";

/** How long a hold lasts before it settles on its own. */
export const HOLD_WINDOW_MS = 72 * 60 * 60 * 1000;

/** Why a settlement couldn't run. */
export class SettleError extends Error {
  constructor(
    readonly code: "empty" | "unbalanced" | "closed",
    message: string,
  ) {
    super(message);
    this.name = "SettleError";
  }
}

/** A payee's part of a settlement. */
export interface Payout {
  payee: string;
  amount: number;
}

/**
 * Settles every open entry in a ledger: holds past their window are captured, refunds net
 * against the charges they reverse, and what's left is rounded once, at the end.
 */
export function settle(ledger: Ledger, now: number): Settlement {
  if (ledger.closed) {
    throw new SettleError("closed", \`Ledger \${ledger.id} is closed\`);
  }
  const open = ledger.entries.filter((entry) => entry.state === "open");
  if (open.length === 0) {
    throw new SettleError("empty", \`Nothing to settle in \${ledger.id}\`);
  }
  const captured: Array<Entry> = [];
  const released: Array<Entry> = [];
  for (const entry of open) {
    if (entry.kind === "hold") {
      const expired = now - entry.at > HOLD_WINDOW_MS;
      (expired ? captured : released).push(entry);
      continue;
    }
    captured.push(entry);
  }
  const net = netRefunds(captured);
  const total = net.reduce((sum, entry) => sum + entry.amount, 0);
  if (Math.abs(total) > ledger.limit) {
    throw new SettleError("unbalanced", \`Settling \${ledger.id} would pass its limit\`);
  }
  return {
    ledger: ledger.id,
    at: now,
    entries: net.map((entry) => entry.id),
    released: released.map((entry) => entry.id),
    total: roundHalfEven(total, ledger.currency.decimals),
  };
}

/** Refunds take their amount off the charge they reverse; one with no charge stands alone. */
export function netRefunds(entries: ReadonlyArray<Entry>): Array<Entry> {
  const byId = new Map(entries.map((entry) => [entry.id, { ...entry }]));
  for (const entry of entries) {
    if (entry.kind !== "refund" || !entry.reverses) {
      continue;
    }
    const charge = byId.get(entry.reverses);
    if (!charge) {
      continue;
    }
    charge.amount += entry.amount;
    byId.delete(entry.id);
  }
  return [...byId.values()].filter((entry) => entry.amount !== 0);
}

/** Splits a settlement by share, with what rounding leaves over going to the first payee. */
export function splitSettlement(settlement: Settlement, shares: ReadonlyArray<Share>): Array<Payout> {
  const whole = shares.reduce((sum, each) => sum + each.share, 0);
  if (whole <= 0) {
    throw new RangeError("Shares must add up to more than zero");
  }
  const parts = shares.map((each) => ({
    payee: each.payee,
    amount: Math.floor((settlement.total * each.share) / whole),
  }));
  const remainder = settlement.total - parts.reduce((sum, part) => sum + part.amount, 0);
  if (parts[0]) {
    parts[0].amount += remainder;
  }
  return parts;
}

/** A payee and their weight in a split. */
export interface Share {
  payee: string;
  share: number;
}

/** Reopens a settled ledger for corrections, if it settled within the last day. */
export function reopen(ledger: Ledger, settlement: Settlement, now: number): Ledger {
  const age = now - settlement.at;
  if (age > 24 * 60 * 60 * 1000 || ledger.closed) {
    throw new SettleError("closed", \`\${ledger.id} settled too long ago to reopen\`);
  }
  const settled = new Set(settlement.entries);
  return {
    ...ledger,
    entries: ledger.entries.map((entry) =>
      settled.has(entry.id) ? { ...entry, state: "open" } : entry,
    ),
  };
}

/** A settlement in a line, for the audit log: "lg_42 settled 18 entries, 1,204.50". */
export function describeSettlement(settlement: Settlement, decimals: number): string {
  const amount = settlement.total.toFixed(decimals);
  const count = settlement.entries.length;
  const noun = count === 1 ? "entry" : "entries";
  return \`\${settlement.ledger} settled \${count} \${noun}, \${amount}\`;
}
`;

/** How many times the tests ran each part of the file: every code line from a marker on runs this often. */
const RUNS: ReadonlyArray<readonly [string, number]> = [
  ["import { roundHalfEven }", 1],
  ["export class SettleError", 1],
  ["    super(message);", 9],
  ["export function settle(", 64],
  ['    throw new SettleError("closed", `Ledger', 2],
  ["  const open = ledger", 62],
  ['    throw new SettleError("empty"', 3],
  ["  const captured", 59],
  ['    if (entry.kind === "hold")', 412],
  ["      const expired", 96],
  ["    captured.push(entry);", 316],
  ["  const net = netRefunds", 59],
  ['    throw new SettleError("unbalanced"', 0],
  ["  return {", 59],
  ["export function netRefunds", 71],
  ['    if (entry.kind !== "refund"', 488],
  ["      continue;", 401],
  ["    const charge = byId", 87],
  ["    if (!charge) {", 87],
  ["      continue;", 0],
  ["    charge.amount", 87],
  ["  return [...byId", 71],
  ["export function splitSettlement", 0],
  ["export function reopen", 6],
  ['    throw new SettleError("closed", `${ledger.id}', 0],
  ["  const settled", 6],
  ["      settled.has", 48],
  ["  };", 6],
  ["export function describeSettlement", 24],
];

/** Lines with branches, and how many of them the tests ran. */
const BRANCHES: ReadonlyArray<readonly [string, number, number]> = [
  ["  if (ledger.closed) {", 2, 2],
  ["  if (open.length === 0) {", 2, 2],
  ['    if (entry.kind === "hold") {', 2, 2],
  ["      (expired ? captured : released)", 1, 2],
  ["  if (Math.abs(total) > ledger.limit) {", 1, 2],
  ['    if (entry.kind !== "refund" || !entry.reverses) {', 3, 4],
  ["    if (!charge) {", 1, 2],
  ["  if (whole <= 0) {", 0, 2],
  ["  if (parts[0]) {", 0, 2],
  ["  if (age > 24 * 60 * 60 * 1000 || ledger.closed) {", 2, 4],
  ["      settled.has(entry.id)", 2, 2],
  ['  const noun = count === 1 ? "entry" : "entries";', 1, 2],
];

/** Whether a line is code a coverage tool measures: not blank, a comment, a type, or a lone brace. */
function isCode(text: string, inType: boolean): boolean {
  const trimmed = text.trim();
  return !(
    inType ||
    trimmed === "" ||
    /^(\/\/|\/\*|\*)/.test(trimmed) ||
    /^[}\])]+[;,)]*$/.test(trimmed) ||
    /^\) \{$/.test(trimmed) ||
    /^import type /.test(trimmed) ||
    /^readonly \w+:|^message: string,$/.test(trimmed)
  );
}

/** Each code line's coverage, from the runs and branches above. */
function measure(source: string): Array<CoverageLine> {
  const measured: Array<CoverageLine> = [];
  let hits = 0;
  let inType = false;
  let runIndex = 0;
  for (const [index, text] of source.split("\n").entries()) {
    const next = RUNS[runIndex];
    if (next && text.startsWith(next[0])) {
      hits = next[1];
      runIndex += 1;
    }
    if (/^export interface /.test(text)) {
      inType = true;
    }
    if (isCode(text, inType)) {
      const branch = BRANCHES.find(([start]) => text.startsWith(start));
      const branches = branch ? { covered: branch[1], total: branch[2] } : undefined;
      const state =
        hits === 0
          ? "missed"
          : branches && branches.covered < branches.total
            ? "partial"
            : "covered";
      measured.push({ line: index + 1, state, hits, branches });
    }
    if (inType && text === "}") {
      inType = false;
    }
  }
  return measured;
}

export const SETTLE_COVERAGE = measure(SETTLE_SOURCE);

/** A file in the list beside it, with coverage made up from a seed. */
export interface CoverageListFile {
  path: string;
  lineCount: number;
  lines: ReadonlyArray<CoverageLine>;
}

/** Made-up coverage for a file of `lineCount` lines: blocks of code, some missed, a few partly run. */
function madeUpCoverage(lineCount: number, seed: number, missRate: number): Array<CoverageLine> {
  const roll = random(seed);
  const lines: Array<CoverageLine> = [];
  let line = 1;
  while (line <= lineCount) {
    const block = 3 + Math.floor(roll() * 14);
    const missed = roll() < missRate;
    const hits = missed ? 0 : 1 + Math.floor(roll() ** 3 * 400);
    for (let at = line; at < Math.min(lineCount + 1, line + block); at++) {
      if (roll() < 0.28) {
        continue;
      }
      const partial = !missed && roll() < 0.06;
      lines.push({
        line: at,
        state: missed ? "missed" : partial ? "partial" : "covered",
        hits,
        branches: partial ? { covered: 1, total: 2 } : undefined,
      });
    }
    line += block + (roll() < 0.3 ? 2 : 1);
  }
  return lines;
}

export const COVERAGE_LIST: ReadonlyArray<CoverageListFile> = [
  { path: SETTLE_PATH, lineCount: SETTLE_SOURCE.split("\n").length - 1, lines: SETTLE_COVERAGE },
  ...(
    [
      ["relay/src/ledger/limits.ts", 212, 0.04],
      ["relay/src/ledger/currency.ts", 96, 0],
      ["relay/src/money/round.ts", 58, 0.12],
      ["relay/src/upload/chunker.ts", 344, 0.18],
      ["relay/src/upload/resume.ts", 1820, 0.32],
      ["relay/src/web/routes.ts", 410, 0.5],
      ["relay/src/web/session.ts", 168, 0.08],
    ] as const
  ).map(([path, lineCount, missRate], index) => ({
    path,
    lineCount,
    lines: madeUpCoverage(lineCount, 40 + index, missRate),
  })),
];
