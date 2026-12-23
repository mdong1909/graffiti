import { listText } from "@graffiti/shared/format/format.js";

import type { FateMatch, FateOperation } from "../fate/activity.ts";
import { operationMatches } from "../fate/activity.ts";

/**
 * What a loading state can say about a wait, from the fate requests in flight and how long
 * each kind usually takes. Plain functions over plain data; `Pending`, `FateLoading` and the
 * header's progress read them.
 */

/** Before this, a wait says nothing about itself: most loads are done by then. */
export const SLOW_AFTER_MS = 1500;

/**
 * React doesn't say which request suspended a boundary, and fate can't either (it shares one
 * request between every component that reads it), so a loading state works it out from timing: the
 * requests that started within this window and `ATTRIBUTION_SETTLE_MS` of it appearing. That's how
 * it stays: no fate change is coming to replace it.
 *
 * Requests that started up to this long before a loading state appeared count as what it
 * waits on. A component asks for its data while rendering and suspends; its fallback mounts
 * just after, or later still when a link's prefetch started the same request on hover.
 */
export const ATTRIBUTION_WINDOW_MS = 1000;

/**
 * Requests that start later than this after a loading state appeared are someone else's: a
 * header warming its cache, a visit being recorded. What suspended it started while it rendered.
 */
export const ATTRIBUTION_SETTLE_MS = 100;

/** How slowly the bar creeps when nothing says how long this takes: halfway in this long. */
const UNKNOWN_HALF_LIFE_MS = 3000;

/**
 * The requests a loading state that appeared at `since` waits on. With `match` it's those
 * for that type (and field), whenever they started; without, those that started just before or
 * as it appeared, which in practice is the request that suspended it. A loading state never
 * waits on a mutation.
 */
export function attributeOperations(
  operations: ReadonlyArray<FateOperation>,
  { since, match }: { since: number; match?: FateMatch | ReadonlyArray<FateMatch> | undefined },
): ReadonlyArray<FateOperation> {
  if (match) {
    const matchers: ReadonlyArray<FateMatch> = "type" in match ? [match] : match;
    return operations.filter((operation) =>
      matchers.some((matcher) => operationMatches(operation, matcher)),
    );
  }
  return operations.filter(
    (operation) =>
      operation.kind !== "mutation" &&
      operation.started >= since - ATTRIBUTION_WINDOW_MS &&
      operation.started <= since + ATTRIBUTION_SETTLE_MS,
  );
}

/** When the wait began: its earliest request, or when the loading state appeared. */
export function waitStarted(operations: ReadonlyArray<FateOperation>, since: number): number {
  return operations.reduce((earliest, operation) => Math.min(earliest, operation.started), since);
}

/** How long the slowest of these usually takes, if any has been timed. */
export function usualWait(
  operations: ReadonlyArray<FateOperation>,
  usualDuration: (key: string) => number | null,
): number | null {
  return operations.reduce<number | null>((longest, operation) => {
    const ms = usualDuration(operation.key);
    return ms === null ? longest : Math.max(longest ?? 0, ms);
  }, null);
}

/** Whether a wait has gone on long enough to say what it's waiting on. */
export function isSlow(elapsed: number, usual: number | null): boolean {
  return elapsed >= SLOW_AFTER_MS || (usual !== null && elapsed >= Math.max(usual * 1.5, 750));
}

/**
 * How full a progress bar is, from 0 to 1: elapsed over the usual time, stopping short of
 * the end, or easing toward 90% when nothing says how long this takes.
 */
export function waitProgress(elapsed: number, usual: number | null): number {
  return usual === null
    ? 0.9 * (1 - 0.5 ** (elapsed / UNKNOWN_HALF_LIFE_MS))
    : Math.min(0.95, elapsed / usual);
}

function seconds(ms: number) {
  return ms < 10_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms / 1000)}s`;
}

/** "1.2s", "1.2s of about 3.0s" or "5.1s, longer than the usual 3.0s". */
export function formatWait(elapsed: number, usual: number | null): string {
  if (usual === null) {
    return seconds(elapsed);
  }
  return elapsed > usual * 1.5
    ? `${seconds(elapsed)}, longer than the usual ${seconds(usual)}`
    : `${seconds(elapsed)} of about ${seconds(usual)}`;
}

/** Words for fields and types whose names don't read well split up, added by the app. */
const LABELS = new Map<string, string>();

/**
 * Words for the app's fields and types whose names don't read well split up ("chain" →
 * "reporting line"), for loading messages. Call it once, from a module the root layout imports.
 */
export function addWaitLabels(labels: Iterable<readonly [name: string, label: string]>): void {
  for (const [name, label] of labels) {
    LABELS.set(name, label);
  }
}

/** `reportCount` → "report count", `ChatConversation` → "chat conversation". */
export function humanize(name: string, labels: ReadonlyMap<string, string> = LABELS): string {
  return (
    labels.get(name) ??
    name
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replaceAll(/([A-Z])([A-Z][a-z])/g, "$1 $2")
      .toLowerCase()
  );
}

/** More than this many are counted rather than named. */
const MAX_NAMED = 3;

function nameSome(names: ReadonlyArray<string>): string | null {
  if (names.length === 0) {
    return null;
  }
  if (names.length <= MAX_NAMED) {
    return listText(names);
  }
  const rest = names.length - (MAX_NAMED - 1);
  return listText([...names.slice(0, MAX_NAMED - 1), `${rest} more`]);
}

/** What a loading state on the page says about itself: the name people know its part by, if any. */
export interface WaitLabel {
  label?: string | undefined;
}

/**
 * What the page's note says it's waiting on, in words, or `null` when nothing says. `waits` are the
 * loading states showing, oldest first. When the oldest has a label, that's the name on the page,
 * so the note gives it and every other one's ("Your team and Time zones"). Otherwise it's worked
 * out from the names of what `operations` fetch.
 */
export function describeWait(
  waits: ReadonlyArray<WaitLabel>,
  operations: ReadonlyArray<FateOperation>,
): string | null {
  return waits[0]?.label
    ? nameSome([...new Set(waits.flatMap(({ label }) => label ?? []))])
    : describeOperations(operations);
}

/**
 * What these requests are fetching, in words: the relations they follow ("reports, reporting
 * line, and teams"), since those are what take time, or else the types they're for ("wiki
 * edits"). `null` when there's nothing to name.
 */
export function describeOperations(operations: ReadonlyArray<FateOperation>): string | null {
  const relations = new Set<string>();
  const types = new Set<string>();
  for (const operation of operations) {
    types.add(operation.type);
    for (const path of operation.select) {
      const dot = path.indexOf(".");
      if (dot > 0) {
        relations.add(path.slice(0, dot));
      }
    }
  }
  return nameSome([...(relations.size > 0 ? relations : types)].map((name) => humanize(name)));
}

/**
 * Whether the header should show the page is still loading after it changed at
 * `navigatedAt`: a request the page made as it appeared (refreshing what it showed from the
 * cache) is still out. Requests made later, by hovering or warming caches, don't count.
 */
export function isRefreshingPage(
  operations: ReadonlyArray<FateOperation>,
  navigatedAt: number | null,
): boolean {
  if (navigatedAt === null) {
    return false;
  }
  // The page renders as the navigation settles, so its requests start just after; a little
  // slack before covers the render landing first.
  return operations.some(
    (operation) =>
      operation.started >= navigatedAt - PAGE_REQUEST_SLACK_MS &&
      operation.started <= navigatedAt + ATTRIBUTION_WINDOW_MS,
  );
}

const PAGE_REQUEST_SLACK_MS = 100;
