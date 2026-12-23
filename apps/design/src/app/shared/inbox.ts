import type { RowStatusKind } from "@graffiti/shared/rowStatuses.ts";
import { calendarDayAt, dayNumber, splitByDay } from "@graffiti/shared/time/time.ts";

import { isUnread, inboxRowKey } from "./notifications.ts";
import type {
  Notification,
  NotificationFacts,
  NotificationThing,
  NotificationsSeen,
  SourceCounts,
  InboxRowState,
  WaitingThing,
} from "./notifications.ts";

/**
 * The Inbox: the bell's items put together by what they're about, one row per thing, with what
 * waits on the viewer first. Plain functions over what fate gives the page, so the page, cfi,
 * and the tests read it the same way.
 */

/** What the Inbox reads of an item: the unread rule's facts, and what a row falls back to. */
export type InboxNotification = NotificationFacts & Pick<Notification, "target" | "url">;

/**
 * One row. Its items are the bell's: as fate serves them, actors as `Person` refs, on the page
 * (`NotificationItem`), and as the sources list them in cfi.
 */
export interface InboxThing<Item extends InboxNotification = InboxNotification> {
  /** `inboxRowKey`: the thing's key, or the item's id for an item about nothing else. */
  key: string;
  /** The tool it comes from, its folder under `src/tools/`. */
  source: string;
  /** What it is, for its pane (`jira.issue`); null for an item that's only itself. */
  kind: string | null;
  /** Its id for that kind; null with no kind. */
  id: string | null;
  title: string;
  url: string;
  /** Every item about it, newest first; empty for a waiting thing nothing has happened on. */
  items: Array<Item>;
  /** What's asked of the viewer while it waits on them, and when it's due; null when nothing is. */
  waiting: { ask: RowStatusKind; at: number | null; due: string | null } | null;
  /** When it last moved: its newest item, or when it started waiting. */
  at: number | null;
  unread: boolean;
  /** Archived, with nothing new since. Never true while it waits on them. */
  archived: boolean;
}

export interface Inbox<Item extends InboxNotification = InboxNotification> {
  /** What waits on the viewer, most recently moved first. */
  waiting: Array<InboxThing<Item>>;
  /** Everything else not archived, newest first. */
  rest: Array<InboxThing<Item>>;
  /** Archived things with nothing new since, newest first. */
  archived: Array<InboxThing<Item>>;
}

/**
 * Puts `items` together by thing (`inboxRowKey`) and adds `waiting`, applying what the viewer
 * marked (`seen.things`) under the bell's unread rule (`isUnread`). A thing they archived comes
 * back once something newer happens on it; one that waits on them can't be archived away.
 */
export function buildInbox<Item extends InboxNotification>(
  items: ReadonlyArray<Item>,
  waiting: ReadonlyArray<WaitingThing>,
  seen: NotificationsSeen,
  /** The viewer's clock, which puts what's overdue first in Your turn; null until it's known. */
  today: InboxToday | null = null,
): Inbox<Item> {
  const things = new Map<string, InboxThing<Item>>();
  const thingOf = (key: string, source: string, thing: NotificationThing | null, item?: Item) => {
    let found = things.get(key);
    if (!found) {
      found = {
        key,
        source,
        kind: thing?.kind ?? null,
        id: thing?.id ?? null,
        // With no title of its own, a thing takes its newest item's target, or its sentence.
        title: thing?.title ?? item?.target ?? key,
        url: thing?.url ?? item?.url ?? "/",
        items: [],
        waiting: null,
        at: null,
        unread: false,
        archived: false,
      };
      things.set(key, found);
    }
    return found;
  };

  for (const item of [...items].sort((a, b) => b.at - a.at)) {
    const thing = thingOf(inboxRowKey(item), item.source, item.thing ?? null, item);
    // A title of its own from any item beats the newest item's sentence.
    if (thing.items.length > 0 && item.thing?.title && !thing.items.some((i) => i.thing?.title)) {
      thing.title = item.thing.title;
    }
    thing.items.push(item);
  }
  for (const entry of waiting) {
    const thing = thingOf(entry.thing.key, entry.source, entry.thing);
    // The waiting list names the thing as its tool does now, which beats an older item's words.
    thing.kind = entry.thing.kind;
    thing.id = entry.thing.id;
    if (entry.thing.title) {
      thing.title = entry.thing.title;
    }
    thing.url = entry.thing.url;
    thing.waiting = { ask: entry.ask, at: entry.at, due: entry.due ?? null };
  }

  const inbox: Inbox<Item> = { waiting: [], rest: [], archived: [] };
  for (const thing of things.values()) {
    const newest = thing.items[0]?.at ?? null;
    thing.at = Math.max(
      newest ?? Number.NEGATIVE_INFINITY,
      thing.waiting?.at ?? Number.NEGATIVE_INFINITY,
    );
    if (!Number.isFinite(thing.at)) {
      thing.at = null;
    }
    const state = seen.things?.[thing.key];
    thing.unread =
      thing.items.length > 0
        ? thing.items.some((item) => isUnread(item, seen))
        : (state?.unreadAt ?? null) !== null;
    thing.archived = thing.waiting === null && isArchived(state, newest);
    (thing.waiting ? inbox.waiting : thing.archived ? inbox.archived : inbox.rest).push(thing);
  }
  for (const list of [inbox.waiting, inbox.rest, inbox.archived]) {
    list.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  }
  if (today) {
    inbox.waiting = overdueFirst(inbox.waiting, (thing) => thing.waiting?.due ?? null, today);
  }
  return inbox;
}

/** Now and the viewer's time zone, for telling what's overdue. */
export interface InboxToday {
  now: number;
  timeZone: string;
}

/**
 * `list` with what's overdue first, due longest ago first, then the rest in the order they came.
 * Overdue means due on a day before today in the viewer's time zone; something due today or
 * later keeps its place.
 */
export function overdueFirst<T>(
  list: ReadonlyArray<T>,
  dueOf: (item: T) => string | null | undefined,
  { now, timeZone }: InboxToday,
): Array<T> {
  const today = dayNumber(now, timeZone);
  const overdue: Array<{ item: T; day: number }> = [];
  const rest: Array<T> = [];
  for (const item of list) {
    const at = calendarDayAt(dueOf(item), timeZone);
    const day = at === null ? null : dayNumber(at, timeZone);
    if (day !== null && day < today) {
      overdue.push({ item, day });
    } else {
      rest.push(item);
    }
  }
  overdue.sort((a, b) => a.day - b.day);
  return [...overdue.map(({ item }) => item), ...rest];
}

/** Whether a thing whose newest item is at `newest` is archived: nothing new since archiving. */
export function isArchived(state: InboxRowState | undefined, newest: number | null): boolean {
  const archivedAt = state?.archivedAt ?? null;
  return archivedAt !== null && (newest === null || newest <= archivedAt);
}

/** The newest item's time on a thing, which marking it read, unread, or archived stores. */
export function thingNewest(thing: Pick<InboxThing, "items" | "waiting">): number {
  return thing.items[0]?.at ?? thing.waiting?.at ?? 0;
}

/** Things in the order the list shows them: what waits first, then the rest. */
export function inboxOrder<Item extends InboxNotification>(
  inbox: Inbox<Item>,
  view: "inbox" | "archived",
): Array<InboxThing<Item>> {
  return view === "archived" ? inbox.archived : [...inbox.waiting, ...inbox.rest];
}

/** Only the things from `sources`, or all of them when it's empty. */
export function filterInbox<Item extends InboxNotification>(
  inbox: Inbox<Item>,
  sources: ReadonlyArray<string>,
): Inbox<Item> {
  if (sources.length === 0) {
    return inbox;
  }
  const keep = (list: Array<InboxThing<Item>>) =>
    list.filter((thing) => sources.includes(thing.source));
  return { waiting: keep(inbox.waiting), rest: keep(inbox.rest), archived: keep(inbox.archived) };
}

/** How many unread things each source has, outside the archive, for the filter. */
export function unreadThingsBySource(inbox: Inbox): SourceCounts {
  const counts: SourceCounts = {};
  for (const thing of [...inbox.waiting, ...inbox.rest]) {
    if (thing.unread) {
      counts[thing.source] = (counts[thing.source] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * The thing after `key` in `order`, or before it at the end, for where the selection goes once
 * `key` is archived; null when nothing's left.
 */
export function neighborOf(order: ReadonlyArray<{ key: string }>, key: string): string | null {
  const index = order.findIndex((thing) => thing.key === key);
  if (index === -1) {
    return null;
  }
  return order[index + 1]?.key ?? order[index - 1]?.key ?? null;
}

/** What the viewer can do to a row. */
export const INBOX_ROW_ACTIONS = ["read", "unread", "archive", "unarchive"] as const;
export type InboxRowAction = (typeof INBOX_ROW_ACTIONS)[number];

/** No marks: how a row reads before the viewer does anything to it. */
export const UNMARKED: InboxRowState = { readAt: null, unreadAt: null, archivedAt: null };

/**
 * A row's marks after `action`, taken while its newest item was at `newest`. Read and unread
 * replace each other, archiving marks it read too, and unarchiving keeps whether it was read.
 */
export function nextThingState(
  previous: InboxRowState | undefined,
  action: InboxRowAction,
  newest: number,
): InboxRowState {
  const state = previous ?? UNMARKED;
  switch (action) {
    case "read":
      return { ...state, readAt: newest, unreadAt: null };
    case "unread":
      return { ...state, readAt: null, unreadAt: newest };
    case "archive":
      return { readAt: newest, unreadAt: null, archivedAt: newest };
    case "unarchive":
      return { ...state, archivedAt: null };
  }
}

/**
 * One row's marks with its key, the shape fate carries them in: a list rather than an object
 * keyed by thing, since fate reads a colon in an object key (`app:42`) as a GraphQL type
 * condition and refuses the optimistic patch.
 */
export interface ThingRow extends InboxRowState {
  thing: string;
}

/** `states` as rows for fate. */
export function thingRows(states: Readonly<Record<string, InboxRowState>>): Array<ThingRow> {
  return Object.entries(states).map(([thing, state]) => ({ thing, ...state }));
}

/** Rows from fate keyed by thing again, for the unread rule. */
export function inboxRowStates(rows: ReadonlyArray<ThingRow>): Record<string, InboxRowState> {
  return Object.fromEntries(
    rows.map(({ thing, readAt, unreadAt, archivedAt }) => [
      thing,
      { readAt, unreadAt, archivedAt },
    ]),
  );
}

/**
 * A heading in the list and the things under it: Your turn, or the day they last moved
 * (`splitByDay`), with neither for things with no time.
 */
export type InboxGroup<Item extends InboxNotification = InboxNotification> = {
  things: Array<InboxThing<Item>>;
} & ({ kind: "turn" } | { kind: "day"; day: string | null; at: number | null });

/** The list's groups: Your turn first, then the rest by day; the archive by day alone. */
export function inboxGroups<Item extends InboxNotification>(
  inbox: Inbox<Item>,
  view: "inbox" | "archived",
  timeZone: string,
): Array<InboxGroup<Item>> {
  const days = splitByDay(
    view === "inbox" ? inbox.rest : inbox.archived,
    (thing) => thing.at,
    timeZone,
  ).map(({ day, at, items }) => ({ kind: "day" as const, day, at, things: items }));
  return view === "inbox" && inbox.waiting.length > 0
    ? [{ kind: "turn", things: inbox.waiting }, ...days]
    : days;
}

/** The heading over what waits on the viewer. */
export const YOUR_TURN = "Your turn";

/**
 * A waiting thing's row status: its ask, except `assigned`. Everything in Your turn or Waiting
 * on you waits on the viewer and most is theirs to do, so "Assigned to you" repeats the heading;
 * only an ask that differs from it (Review, Waiting on you) says something.
 */
export function waitingStatus(ask: RowStatusKind): RowStatusKind | undefined {
  return ask === "assigned" ? undefined : ask;
}
