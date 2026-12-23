import type { RowStatusKind } from "../rowStatuses.ts";

/**
 * What a bell lists, in the shape every app shares: an app that hands Graffiti notifications
 * types them from here, and Graffiti's bell, Inbox, and Waiting on you read the same shapes.
 */

/**
 * What an item is about: an issue, a thread, a post. An inbox lists every item about the same
 * thing as one row.
 */
export interface NotificationThing {
  /** Stable and unique across sources, under the source's own prefix: `jira:issue:CR-1`. */
  key: string;
  /** What kind of thing it is, which picks its pane: `jira.issue`, `bastion.thread`. */
  kind: string;
  /** Its id for that kind: `CR-1`. */
  id: string;
  /** The row's title, `CR-1 Add a token`; null to use what its newest item says. */
  title: string | null;
  /** The thing itself, as an absolute URL or a path in the app that shows it. */
  url: string;
}

export interface Notification {
  /**
   * Stable across reads, so the same event keeps its id, and unique across sources:
   * `jira:comment:CR-1:123`.
   */
  id: string;
  /**
   * Where it comes from, whose icon and color mark it: a tool's folder, or an outside app's id.
   * The app reading the source sets it, whatever the source sent.
   */
  source: string;
  /** Who did it, or null when the source doesn't say. */
  actor: { name: string; username: string | null; email: string | null } | null;
  /**
   * What happened, as one translated sentence with `{actor}` and `{target}` where who did it
   * and what it happened on go (`@graffiti/shared/lines/lineSentence.ts`): "{actor} assigned you
   * {target}". With no actor, the source's name stands in for theirs ("Jira assigned you
   * CR-1"); a sentence without `{actor}` stands alone ("An admin hid your emoji {target}").
   */
  sentence: string;
  /** What it happened on, as the source names it: "CR-123 Add a token". */
  target: string;
  /** A line of what was said, for comments and mentions. */
  excerpt: string | null;
  /** When it happened, in ms since the epoch. Unread means newer than the viewer last looked. */
  at: number;
  /** Where to read it. */
  url: string;
  /**
   * What it's about, so an inbox puts every item about one thing in one row, and a page listing
   * that thing marks its row instead of listing the item again. Null only for an item that's
   * about nothing but itself; required, so no source can leave it out by mistake.
   */
  thing: NotificationThing | null;
  /**
   * Whether the viewer read it, set only by an app that keeps its own read state. Read there,
   * it's never unread in the bell.
   */
  read?: boolean;
}

/**
 * Something waiting on the viewer until it's done: an issue assigned to them and unresolved, a
 * decision only they can make. Listed for as long as its source lists it, whoever acts on it and
 * wherever, so it has no read state of its own.
 */
export interface WaitingThing {
  thing: NotificationThing;
  /** Where it comes from, as `Notification.source`. */
  source: string;
  /** What's asked of them, as a row's status: `assigned`, `review`, `waiting`. */
  ask: RowStatusKind;
  /** Since when, or when it last changed, in ms since the epoch; null when the source doesn't say. */
  at: number | null;
  /**
   * The day it's due, `2026-12-20`, when the source has one (a Jira due date). Lists show it in
   * place of `at`, since when it's due matters more than when it moved.
   */
  due?: string | null | undefined;
}
