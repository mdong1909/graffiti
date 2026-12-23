import {
  ACTIVE_HEARTBEAT_MS,
  HIDDEN_IDLE_AFTER_MS,
  IDLE_AFTER_MS,
  MAX_WATCHED,
  onlineId,
} from "@graffiti/shared/presence/online.ts";
import type {
  Online,
  onlineClientMessage,
  onlineServerMessage,
} from "@graffiti/shared/presence/online.ts";
import { useEffect, useSyncExternalStore } from "react";
import type { z } from "zod";

import { openRoom } from "../realtime/index.ts";
import type { Room, RoomConnectOptions, RoomSocket } from "../realtime/index.ts";

/**
 * The browser side of the online room: one WebSocket per tab to the app's `defineOnlineRoom`.
 *
 * It reports whether this tab is active, judged from real interactions (clicks, keys,
 * scrolling, touches, and pointer movement while the window has focus) and whether the tab
 * is visible. It also tells the room which people the page shows, gathered from every
 * mounted `useOnline`, and keeps what the room says about them.
 *
 * The socket is an `openRoom` from `@graffiti/client/realtime/index.ts`, which reconnects with backoff, at once
 * when the browser is back online or the tab is visible, and after the device sleeps. It stays
 * open while the tab is hidden, since the room says a hidden tab is idle rather than gone. The
 * room forgets a tab with its socket, so each open resends whether it's active and whom it's
 * watching, and nothing sent while closed is kept.
 */

/** Pointer movement counts at most this often, so a bumped desk doesn't keep anyone online. */
const POINTER_MOVE_EVERY_MS = 30_000;
/** How often the tab checks whether it has gone idle. */
const CHECK_EVERY_MS = 15_000;
/** Mounting and unmounting avatars settles before the watch list is sent. */
const WATCH_DEBOUNCE_MS = 250;

type Listener = () => void;

/** A message of the app's own, on a room it has do more than say who's online (`onlineTabs`). */
interface AppMessage {
  type: `app:${string}`;
}

/** The socket `connect()` returns for the app's online room. */
export type OnlineSocket = RoomSocket & {
  send(message: z.input<typeof onlineClientMessage>): void;
  on(
    type: "message",
    handler: (message: z.output<typeof onlineServerMessage> | AppMessage) => void,
  ): () => void;
};
type OnlineEvent = z.input<typeof onlineClientMessage>;

let room: Room<OnlineSocket> | null = null;

const people = new Map<string, Online>();
const personListeners = new Map<string, Set<Listener>>();
const watchCounts = new Map<string, number>();
let watchTimer: ReturnType<typeof setTimeout> | undefined;

let lastInteraction = Date.now();
let lastPointerMove = 0;
let hiddenAt: number | null = null;
let reportedActive: boolean | null = null;
let lastReportAt = 0;

function send(event: OnlineEvent) {
  room?.send(event);
}

function isActive(now = Date.now()) {
  if (now - lastInteraction >= IDLE_AFTER_MS) {
    return false;
  }
  return hiddenAt === null || now - hiddenAt < HIDDEN_IDLE_AFTER_MS;
}

function report({ force = false } = {}) {
  const now = Date.now();
  const active = isActive(now);
  // Only real interactions since the last report move `lastActiveAt` on.
  const heartbeat =
    active && lastInteraction > lastReportAt && now - lastReportAt >= ACTIVE_HEARTBEAT_MS;
  if (!force && active === reportedActive && !heartbeat) {
    return;
  }
  reportedActive = active;
  lastReportAt = now;
  send({ type: "activity", active });
}

function interacted() {
  lastInteraction = Date.now();
  if (reportedActive !== true) {
    report();
  }
}

function pointerMoved() {
  const now = Date.now();
  if (now - lastPointerMove >= POINTER_MOVE_EVERY_MS && document.hasFocus()) {
    lastPointerMove = now;
    interacted();
  }
}

function visibilityChanged() {
  if (document.visibilityState === "visible") {
    hiddenAt = null;
    interacted();
  } else {
    hiddenAt = Date.now();
  }
}

function sendWatchList() {
  send({ type: "watch", ids: [...watchCounts.keys()].slice(0, MAX_WATCHED) });
}

function scheduleWatchList() {
  clearTimeout(watchTimer);
  watchTimer = setTimeout(sendWatchList, WATCH_DEBOUNCE_MS);
}

function notify(listeners: Set<Listener> | undefined) {
  for (const listener of listeners ?? []) {
    listener();
  }
}

const INTERACTIONS = ["pointerdown", "keydown", "wheel", "touchstart", "focus"] as const;

/**
 * Opens the socket and starts watching for activity; returns a function that stops both. Call it
 * once for a signed-in tab, with the app's route:
 * `startOnline((options) => connect("/online", options))`. In React, `useOnlineRoom` does.
 */
export function startOnline(connect: (options: RoomConnectOptions) => OnlineSocket): () => void {
  if (room) {
    return () => {};
  }
  hiddenAt = document.visibilityState === "hidden" ? Date.now() : null;
  lastInteraction = Date.now();

  const current = openRoom({
    name: "online",
    connect: (options) => {
      const socket = connect(options);
      socket.on("message", (event) => {
        if (event.type !== "online") {
          return;
        }
        for (const { id, ...online } of event.people) {
          people.set(id, online);
          notify(personListeners.get(id));
        }
      });
      socket.on("close", () => {
        reportedActive = null;
      });
      return socket;
    },
    onOpen: () => {
      report({ force: true });
      sendWatchList();
    },
    queueWhileClosed: false,
    releaseHiddenAfter: false,
  });
  room = current;

  for (const type of INTERACTIONS) {
    window.addEventListener(type, interacted, { capture: true, passive: true });
  }
  window.addEventListener("scroll", interacted, { capture: true, passive: true });
  window.addEventListener("pointermove", pointerMoved, { passive: true });
  document.addEventListener("visibilitychange", visibilityChanged);
  const timer = setInterval(() => report(), CHECK_EVERY_MS);

  return () => {
    clearInterval(timer);
    clearTimeout(watchTimer);
    for (const type of INTERACTIONS) {
      window.removeEventListener(type, interacted, { capture: true });
    }
    window.removeEventListener("scroll", interacted, { capture: true });
    window.removeEventListener("pointermove", pointerMoved);
    document.removeEventListener("visibilitychange", visibilityChanged);
    current.close();
    room = null;
    reportedActive = null;
  };
}

function watch(id: string) {
  const count = watchCounts.get(id) ?? 0;
  watchCounts.set(id, count + 1);
  if (count === 0) {
    scheduleWatchList();
  }
  return () => {
    const remaining = (watchCounts.get(id) ?? 1) - 1;
    if (remaining > 0) {
      watchCounts.set(id, remaining);
      return;
    }
    watchCounts.delete(id);
    scheduleWatchList();
  };
}

const getNull = () => null;

/** Who's online in a demo, as `useMadeUpOnline` takes it. */
export interface MadeUpOnline {
  /** Each made-up person's status, as the room would send it; anyone left out stays unknown. */
  people: ReadonlyMap<string, Online>;
}

/**
 * Says who's online without the room, for a demo of made-up people, whose pages never connect to
 * it. `madeUp` is called once the page is in the browser, so its times can count from the demo's
 * clock. Render it in the shell beside `useOnlineRoom`, with `null` outside a demo and the room
 * turned off inside one.
 */
export function useMadeUpOnline(madeUp: (() => MadeUpOnline) | null): void {
  useEffect(() => {
    if (!madeUp) {
      return;
    }
    const { people: madeUpPeople } = madeUp();
    for (const [id, online] of madeUpPeople) {
      people.set(id, online);
      notify(personListeners.get(id));
    }
    return () => {
      for (const id of madeUpPeople.keys()) {
        people.delete(id);
        notify(personListeners.get(id));
      }
    };
  }, [madeUp]);
}

/**
 * Keeps this tab's one socket to the app's online room open while someone's signed in, for the dots
 * on faces and telling others this tab is in use. Render it once, in the
 * root layout or shell. `connect` binds the app's own route, at module level so it stays the same:
 *
 * ```ts
 * const connectOnline = (options: RoomConnectOptions) => connect("/online", options);
 * useOnlineRoom(user !== null, connectOnline);
 * ```
 */
export function useOnlineRoom(
  signedIn: boolean,
  connect: (options: RoomConnectOptions) => OnlineSocket,
): void {
  useEffect(() => (signedIn ? startOnline(connect) : undefined), [signedIn, connect]);
}

/**
 * Whether someone (by the id the room's `identify` gives) has the app open, or `null` until the
 * room has said. Mounting this is what asks the room about them. Always `null` while server
 * rendering.
 */
export function useOnline(id: string | null): Online | null {
  const valid = id !== null && onlineId.safeParse(id).success ? id : null;
  useEffect(() => (valid ? watch(valid) : undefined), [valid]);
  return useSyncExternalStore(
    (listener) => {
      if (!valid) {
        return () => {};
      }
      let listeners = personListeners.get(valid);
      if (!listeners) {
        listeners = new Set();
        personListeners.set(valid, listeners);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          personListeners.delete(valid);
        }
      };
    },
    () => (valid ? (people.get(valid) ?? null) : null),
    getNull,
  );
}
