import { useSyncExternalStore } from "react";

/**
 * Where one connection stands: the state of `void/ws`'s and `void/live`'s `status` events, which
 * rooms and fate's stream pass through, and `refused`, a room's own, since Void retries every
 * close:
 *
 * - `connecting`: opening for the first time.
 * - `open`: connected.
 * - `retrying`: dropped, and waiting to try again.
 * - `paused`: waiting for something before trying: the tab to be visible, or the browser to be
 *   back online.
 * - `refused`: the server closed it for good (a 4400–4499 close code), so it isn't retried.
 */
export type ConnectionStatus = "connecting" | "open" | "retrying" | "paused" | "refused";

/**
 * Where the tab stands across all its connections, for the shell's offline note:
 *
 * - `connected`: nothing has dropped.
 * - `reconnecting`: a connection that was open dropped and is coming back.
 * - `offline`: the browser is offline.
 * - `refused`: a server turned a connection away; reloading the page signs in again.
 */
export type ConnectionSummary = "connected" | "reconnecting" | "offline" | "refused";

export type ConnectionSnapshot = {
  summary: ConnectionSummary;
  /** When `summary` last changed, from `Date.now()`. */
  since: number;
};

export type ConnectionStatusStore = {
  /** Says where the connection named `id` stands. */
  report: (id: string, status: ConnectionStatus) => void;
  /** Forgets a connection that was closed on purpose. */
  remove: (id: string) => void;
  snapshot: () => ConnectionSnapshot;
  subscribe: (listener: () => void) => () => void;
};

/** Where the store hears whether the browser is online; tests pass fakes. */
export type OnlineSource = {
  /** Fires `online` and `offline`. */
  window: EventTarget;
  navigator: { readonly onLine: boolean };
};

export type ConnectionStatusStoreOptions = {
  now?: (() => number) | undefined;
  /** The browser's, by default; `null` on the server, where it's always online. */
  online?: OnlineSource | null | undefined;
};

function browserOnline(): OnlineSource | null {
  return typeof window === "undefined" ? null : { window, navigator };
}

function summarize(
  online: boolean,
  statuses: Map<string, ConnectionStatus>,
  opened: ReadonlySet<string>,
): ConnectionSummary {
  if (!online) {
    return "offline";
  }
  let summary: ConnectionSummary = "connected";
  for (const [id, status] of statuses) {
    if (status === "refused") {
      return "refused";
    }
    if (status === "retrying" && opened.has(id)) {
      summary = "reconnecting";
    }
  }
  return summary;
}

/**
 * Every connection's status, rolled up into one answer, with whether the browser is online.
 * Connections report as they change; a first `connecting` and a `paused` count as connected,
 * since nothing the person sees is stale. Only a connection that has been open counts as
 * reconnecting: one that never opened (a server that turns every attempt away, as Graffiti's demo
 * mode does) has nothing to resume.
 */
// Void reports each socket and stream; this rolls them into one answer for the note.
export function createConnectionStatusStore({
  now = Date.now,
  online = browserOnline(),
}: ConnectionStatusStoreOptions = {}): ConnectionStatusStore {
  const statuses = new Map<string, ConnectionStatus>();
  const opened = new Set<string>();
  const listeners = new Set<() => void>();
  const isOnline = () => online?.navigator.onLine ?? true;
  let current: ConnectionSnapshot = {
    summary: summarize(isOnline(), statuses, opened),
    since: now(),
  };

  function update() {
    const summary = summarize(isOnline(), statuses, opened);
    if (summary === current.summary) {
      return;
    }
    current = { summary, since: now() };
    for (const listener of listeners) {
      listener();
    }
  }

  online?.window.addEventListener("online", update);
  online?.window.addEventListener("offline", update);

  return {
    report(id, status) {
      statuses.set(id, status);
      if (status === "open") {
        opened.add(id);
      }
      update();
    },
    remove(id) {
      statuses.delete(id);
      opened.delete(id);
      update();
    },
    snapshot: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The tab's connections: every room and fate's live stream report here. */
export const connectionStatus: ConnectionStatusStore = createConnectionStatusStore();

const SERVER_SNAPSHOT: ConnectionSnapshot = { summary: "connected", since: 0 };

/** Where the tab's connections stand; always `connected` while server rendering. */
export function useConnectionStatus(
  store: ConnectionStatusStore = connectionStatus,
): ConnectionSnapshot {
  return useSyncExternalStore(store.subscribe, store.snapshot, () => SERVER_SNAPSHOT);
}
