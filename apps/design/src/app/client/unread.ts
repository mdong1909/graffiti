import { createContext, use, useEffect, useSyncExternalStore } from "react";

import { OUTSIDE_APPS } from "../tools/outside-apps.ts";
import { notificationSources } from "../tools/registry.ts";

/** How many notifications are unread, all told and from each source (tool folder). */
export interface UnreadCounts {
  total: number;
  bySource: Readonly<Record<string, number>>;
}

const NONE: UnreadCounts = { total: 0, bySource: {} };

function sameCounts(a: UnreadCounts, b: UnreadCounts): boolean {
  const sources = new Set([...Object.keys(a.bySource), ...Object.keys(b.bySource)]);
  return (
    a.total === b.total && [...sources].every((source) => a.bySource[source] === b.bySource[source])
  );
}

/**
 * The viewer's unread notifications as the bell last read them, for the tab's title and icon
 * and each tool's dot. Kept outside React's tree like the page's head (`PageHeadStore`), so a
 * new count re-renders only what shows it, never the shell around server-rendered boundaries.
 */
export interface UnreadStore {
  get: () => UnreadCounts;
  set: (counts: UnreadCounts) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createUnreadStore(): UnreadStore {
  let counts = NONE;
  const listeners = new Set<() => void>();
  return {
    get: () => counts,
    set: (next) => {
      if (sameCounts(next, counts)) {
        return;
      }
      counts = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Provided once by the shell; its value never changes. */
export const UnreadStoreContext = createContext<UnreadStore>(createUnreadStore());

const noUnread = () => 0;
const noDot = () => false;

/** How many notifications are unread, 0 until the bell has read them. */
export function useUnreadCount(): number {
  const store = use(UnreadStoreContext);
  return useSyncExternalStore(store.subscribe, () => store.get().total, noUnread);
}

/**
 * Each tool's notification source, by the tool's address: Graffiti's tools that set
 * `notifications`, and each other Void app's tool, whose items name the app as their source.
 */
const SOURCE_BY_HREF = new Map<string, string>([
  ...notificationSources().flatMap(({ id, tool }) => (tool.href ? [[tool.href, id] as const] : [])),
  ...OUTSIDE_APPS.map((app) => [app.origin, app.id] as const),
]);

/**
 * Whether the tool at `href` has something unread, for its dot in the sidebar, the tab bar, and
 * its tile. Re-renders only when that turns on or off.
 */
export function useToolHasUnread(href: string): boolean {
  const store = use(UnreadStoreContext);
  const source = SOURCE_BY_HREF.get(href);
  return useSyncExternalStore(
    store.subscribe,
    () => source !== undefined && (store.get().bySource[source] ?? 0) > 0,
    noDot,
  );
}

/** Tells the tab and the tools what's unread, while the bell showing it is mounted. */
export function useReportUnread(counts: UnreadCounts) {
  const { set } = use(UnreadStoreContext);
  useEffect(() => set(counts), [set, counts]);
  useEffect(() => () => set(NONE), [set]);
}
