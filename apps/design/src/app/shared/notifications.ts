/**
 * What the header's bell lists: things that happened to the viewer, merged from every
 * notification source a tool declares, newest first. A tool sets `notifications` in its
 * `tool.ts` and exports `defineNotificationSource(...)` from a `notifications.server.ts` beside
 * it; the bell needs no change. Read state is one "last seen" time per person, the same for
 * every source, so a source only has to say when each thing happened, plus what the viewer
 * marked read, unread, or archived in the Inbox, per thing.
 */

import type {
  Notification,
  NotificationThing,
  WaitingThing,
} from "@graffiti/shared/shell/notifications.ts";

import type { NotifiedEvent } from "../records.ts";

export type { Notification, NotificationThing, WaitingThing };

/**
 * What the unread rule and the Inbox read of a notification: the item as a source lists it, or
 * as fate serves it with its actor a `Person` (`src/server/fate/notifications.ts`).
 */
export type NotificationFacts = Pick<Notification, "id" | "source" | "at" | "thing" | "read">;

/** The Inbox row an item belongs to: its thing's key, or the item alone when it has none. */
export function inboxRowKey(item: Pick<Notification, "id" | "thing">): string {
  return item.thing?.key ?? item.id;
}

export interface WaitingFeed {
  /** Every source's waiting things, most recent first. */
  items: Array<WaitingThing>;
  /** Sources that couldn't be read just now, by tool folder. */
  unavailable: Array<string>;
}

export type WaitingResponse =
  | { status: "ok"; items: Array<Omit<WaitingThing, "source">> }
  | { status: "unavailable" };

export interface NotificationFeed {
  /** Every source's items together, newest first. */
  items: Array<Notification>;
  /** Sources that couldn't be read just now, not connected or failing, by tool folder. */
  unavailable: Array<string>;
}

export interface NotificationSourceInput {
  /** The viewer's auth user id, whose connections the source reads with. */
  userId: string;
  /** Their Graffiti username, when they have one. */
  username: string | null;
  /** Their email, from the verified sign-in. */
  email: string;
  /** The request the bell is read on, for checks that go with it, such as whether they're an admin. */
  request: Request;
  now: number;
}

/** What a source's items are read with. */
export interface NotificationListInput extends NotificationSourceInput {
  /**
   * What the event log tells the viewer that this source's tool lists, newest first
   * (`eventsForBell`): one read of the log, shared by every source.
   */
  events: () => Promise<ReadonlyArray<NotifiedEvent>>;
}

export type NotificationSourceResponse =
  | { status: "ok"; items: Array<Notification> }
  /** The service isn't connected, or couldn't be reached. */
  | { status: "unavailable" };

export interface NotificationSource {
  list: (input: NotificationListInput) => Promise<NotificationSourceResponse>;
  /** What waits on the viewer in this tool right now, for the Inbox's Your turn. */
  waiting?: (input: NotificationSourceInput) => Promise<WaitingResponse>;
}

/**
 * Identity helper that type-checks a notification source in
 * `src/tools/<slug>/notifications.server.ts`. The tool's `tool.ts` must also set
 * `notifications`, which says what the bell shows while the source isn't connected.
 */
export function defineNotificationSource(source: NotificationSource): NotificationSource {
  return source;
}

/** Most items the bell gets from all sources together. */
export const MAX_NOTIFICATIONS = 30;

/**
 * Whether `url` is safe to link to: a path on Graffiti, or an http(s) URL, never
 * `javascript:` or the like. Anything with a backslash, a space or a control character is
 * refused outright, since browsers drop tabs and newlines and read `\\` as `/`, which can turn
 * a path like `/\t/evil.com` into `//evil.com`, another site.
 */
export function isLinkableUrl(url: string): boolean {
  // oxlint-disable-next-line no-control-regex
  if (/[\u0000-\u0020\u007f\\]/.test(url)) {
    return false;
  }
  if (url.startsWith("/")) {
    return !url.startsWith("//");
  }
  try {
    return ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

/** Merges sources' items, newest first, at most `MAX_NOTIFICATIONS`, without repeats. */
export function mergeNotifications(lists: ReadonlyArray<ReadonlyArray<Notification>>) {
  const seen = new Set<string>();
  return lists
    .flat()
    .filter((item) => !seen.has(item.id) && Boolean(seen.add(item.id)))
    .sort((a, b) => b.at - a.at)
    .slice(0, MAX_NOTIFICATIONS);
}

/** What reading every source gave: the feed, and which sources threw (and with what). */
export interface CollectedNotifications {
  feed: NotificationFeed;
  threw: Array<{ id: string; error: unknown }>;
}

/**
 * Reads every source in `sources` (keyed by tool folder) for one person and merges what they
 * say. Each item is stamped with its source's id, whatever the source put there, and items
 * whose link isn't safe are dropped. A source that throws, at once or later, or hands back
 * something malformed, is listed as unavailable and in `threw`; one that can't be read is
 * listed as unavailable. The rest still show. `events` gives each source what the event log has
 * for it.
 */
export async function collectNotifications(
  sources: ReadonlyMap<string, NotificationSource>,
  input: NotificationSourceInput,
  events: (source: string) => Promise<ReadonlyArray<NotifiedEvent>>,
): Promise<CollectedNotifications> {
  const results = await Promise.all(
    [...sources].map(async ([id, source]) => {
      try {
        const response = await source.list({ ...input, events: () => events(id) });
        if (response.status !== "ok") {
          return { id, items: null, error: null };
        }
        const items = response.items
          .filter((item) => isLinkableUrl(item.url))
          .map((item) => ({ ...item, source: id }));
        return { id, items, error: null };
      } catch (error) {
        return { id, items: null, error: { error } };
      }
    }),
  );
  return {
    feed: {
      items: mergeNotifications(results.flatMap(({ items }) => (items ? [items] : []))),
      unavailable: results.filter(({ items }) => items === null).map(({ id }) => id),
    },
    threw: results.flatMap(({ id, error }) => (error ? [{ id, error: error.error }] : [])),
  };
}

/** Most waiting things the Inbox gets from all sources together. */
export const MAX_WAITING = 50;

/** What reading every source's waiting list gave, and which sources threw. */
export interface CollectedWaiting {
  feed: WaitingFeed;
  threw: Array<{ id: string; error: unknown }>;
}

/**
 * Reads the waiting list of every source in `sources` that has one, for one person. Each thing
 * is stamped with its source's id, things whose link isn't safe are dropped, and a thing listed
 * twice is kept once. The rest of the rules are `collectNotifications`'s.
 */
export async function collectWaiting(
  sources: ReadonlyMap<string, NotificationSource>,
  input: NotificationSourceInput,
): Promise<CollectedWaiting> {
  const results = await Promise.all(
    [...sources].flatMap(([id, source]) => {
      const waiting = source.waiting;
      if (!waiting) {
        return [];
      }
      return [
        (async () => {
          try {
            const response = await waiting(input);
            if (response.status !== "ok") {
              return { id, items: null, error: null };
            }
            const items = response.items
              .filter((item) => isLinkableUrl(item.thing.url))
              .map((item) => ({ ...item, source: id }));
            return { id, items, error: null };
          } catch (error) {
            return { id, items: null, error: { error } };
          }
        })(),
      ];
    }),
  );
  const seen = new Set<string>();
  const items = results
    .flatMap(({ items }) => items ?? [])
    .filter((item) => !seen.has(item.thing.key) && Boolean(seen.add(item.thing.key)))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, MAX_WAITING);
  return {
    feed: {
      items,
      unavailable: results.filter(({ items }) => items === null).map(({ id }) => id),
    },
    threw: results.flatMap(({ id, error }) => (error ? [{ id, error: error.error }] : [])),
  };
}

/**
 * What the viewer has seen: up to `all` when they last opened the bell (null: never), up to
 * each tool's time when they last opened that tool's page, keyed by source, and what they
 * marked in the Inbox, keyed by thing (`inboxRowKey`).
 */
export interface NotificationsSeen {
  all: number | null;
  bySource: Readonly<SourceTimes>;
  things?: Readonly<Record<string, InboxRowState>>;
}

/**
 * What the viewer did to one Inbox row, each time being the newest item's then: marked it read
 * (or opened it), marked it unread, or archived it. Marking read clears unread and the other
 * way round; archiving also marks it read. Anything newer than the time counts again. On the
 * server, `readAt` is the viewer's seen mark on `inbox:<thing>`, null while the row is unread.
 */
export interface InboxRowState {
  readAt: number | null;
  unreadAt: number | null;
  archivedAt: number | null;
}

/** A time for each notification source, by tool folder: when the viewer last opened its page. */
export type SourceTimes = Record<string, number>;

/** How many unread items each notification source has, by tool folder. */
export type SourceCounts = Record<string, number>;

/** Someone who has never opened the bell or a tool. */
export const NOTHING_SEEN: NotificationsSeen = { all: null, bySource: {} };

/**
 * The one rule for what's unread, which the bell's count, the tab, every tool's dot, and the
 * Inbox read: newer than when the viewer last opened the bell, and than when they last opened
 * the tool it came from. What they did to its row in the Inbox comes first: marked unread
 * (then it and anything newer are unread) or read (then it and anything older aren't). An
 * outside app's item that its app says was read never is.
 */
export function isUnread(item: NotificationFacts, seen: NotificationsSeen): boolean {
  if (item.read === true) {
    return false;
  }
  const state = seen.things?.[inboxRowKey(item)];
  const unreadAt = state?.unreadAt ?? null;
  if (unreadAt !== null && item.at >= unreadAt) {
    return true;
  }
  const readAt = state?.readAt ?? null;
  if (readAt !== null && item.at <= readAt) {
    return false;
  }
  const tool = seen.bySource[item.source];
  if (tool !== undefined && item.at <= tool) {
    return false;
  }
  return seen.all === null || item.at > seen.all;
}

/** How many items are unread, for the bell's count and the tab's title. */
export function unreadCount(
  items: ReadonlyArray<NotificationFacts>,
  seen: NotificationsSeen,
): number {
  return items.filter((item) => isUnread(item, seen)).length;
}

/** How many items are unread from each source, for the tools' dots; sources with none are left out. */
export function unreadBySource(items: ReadonlyArray<NotificationFacts>, seen: NotificationsSeen) {
  const counts: SourceCounts = {};
  for (const item of items) {
    if (isUnread(item, seen)) {
      counts[item.source] = (counts[item.source] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Per-source seen times as stored, keeping only sources with a time that fits, so a value
 * written by older code or by hand reads as nothing seen rather than breaking the bell.
 */
export function parseSourceSeen(value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const seen: SourceTimes = {};
  for (const [source, at] of Object.entries(value)) {
    if (typeof at === "number" && Number.isFinite(at) && at >= 0) {
      seen[source] = at;
    }
  }
  return seen;
}

/** The newest item's time, which opening the bell stores as seen; null for none. */
export function newestAt(items: ReadonlyArray<Pick<Notification, "at">>): number | null {
  return items.reduce<number | null>(
    (max, item) => (max === null || item.at > max ? item.at : max),
    null,
  );
}

/** How far a seen time capped at the clock must move before it's written again. */
const CAPPED_STEP_MS = 60_000;

/**
 * The seen time to store when someone who last looked at `stored` opens the bell showing items
 * up to `newest`, or null when nothing needs writing: nothing newer, so opening the bell again
 * and again costs no write. Never ahead of `now`, so an item dated in the future (a clock
 * running fast) can't hide what comes after it; while such an item is newest, the stored time
 * only moves once a minute, not on every open.
 *
 * One time covers every source, so a source that couldn't be read while the bell was opened
 * has its older items counted as seen once it's back: the price of not keeping state per item.
 */
export function nextSeenAt(stored: number | null, newest: number, now: number): number | null {
  const next = Math.min(newest, now);
  if (stored === null) {
    return next;
  }
  if (next <= stored || (newest > now && next - stored < CAPPED_STEP_MS)) {
    return null;
  }
  return next;
}
