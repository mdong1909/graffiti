import type { VoidSocketCloseEvent, VoidSocketStatus } from "void/ws";

import { connectionStatus } from "./status.ts";
import type { ConnectionStatus, ConnectionStatusStore } from "./status.ts";

/**
 * The parts of a `VoidSocket` (from `void/ws`'s `connect()`) a room uses. The app binds its own
 * `message` handler when it connects, so the message types stay the app's.
 */
export type RoomSocket = {
  send(message: never): void;
  close(code?: number, reason?: string): void;
  on(type: "status", handler: (status: VoidSocketStatus) => void): () => void;
  on(type: "close", handler: (event: VoidSocketCloseEvent) => void): () => void;
};

/** What a socket's `send` takes. */
export type RoomMessage<S extends RoomSocket> = Parameters<S["send"]>[0];

/** What a room asks `connect()` for: its hidden-tab release and a heartbeat on wake. */
export type RoomConnectOptions = {
  heartbeat: "wake";
  releaseHiddenAfter: number | false;
};

export type RoomOptions<S extends RoomSocket> = {
  /** Names the room in the status store. One room per name in a tab. */
  name: string;
  /**
   * Opens the socket once. Pass the options on to `connect()` and bind the socket's `message`
   * handler here: `(options) => { const s = connect("/x", options); s.on("message", onMessage);
   * return s; }`.
   */
  connect: (options: RoomConnectOptions) => S;
  /**
   * Runs each time the socket opens, before anything queued is sent: resend what the server
   * forgets with the socket (who this tab is watching, where a transcript was left).
   */
  onOpen?: ((socket: S) => void) | undefined;
  /**
   * Keeps what's sent while the socket is closed and sends it once it opens (the default), or
   * drops it, for a room whose `onOpen` resends everything.
   */
  queueWhileClosed?: boolean | undefined;
  /**
   * Lets the socket go once the tab has been hidden this many milliseconds, reopening when it's
   * visible again. `false` keeps it open, for a room that says the tab is away rather than gone.
   */
  releaseHiddenAfter?: number | false | undefined;
  /** Where the room reports its `status`: the tab's `connectionStatus` by default. */
  store?: ConnectionStatusStore | undefined;
};

export type Room<S extends RoomSocket> = {
  /** Sends now, or queues or drops it while closed (`queueWhileClosed`). */
  send(message: RoomMessage<S>): void;
  /** Where the socket stands: Void's status, or `refused`. */
  readonly status: ConnectionStatus;
  /** Closes the socket for good. */
  close(): void;
};

/** A tab hidden this long has its socket let go, as `void/live` does with its stream. */
export const RELEASE_HIDDEN_AFTER_MS = 60_000;
/** At most this many messages wait for a socket to open; older ones are dropped. */
export const MAX_QUEUED = 100;

/** A room's refusal: it's closed for good, and retrying would be refused again. */
export function isRefusal(code: number | undefined): boolean {
  return code !== undefined && code >= 4400 && code < 4500;
}

/**
 * One WebSocket to a Void room that stays connected for as long as the page wants it.
 *
 * Void's `connect()` reconnects with jittered backoff, at once when the browser is back online or
 * the tab is visible, and checks the socket with a ping when the device wakes. A room adds what
 * Void leaves to the app:
 *
 * - it lets go after a minute hidden (`releaseHiddenAfter`, which Void leaves off);
 * - a 4400–4499 close is a refusal and isn't retried, since Void retries every close;
 * - each open runs `onOpen` so the app can resend what the server lost, then sends anything queued;
 * - its status is reported to `connectionStatus` under `name`, for the shell's offline note.
 */
export function openRoom<S extends RoomSocket>(options: RoomOptions<S>): Room<S> {
  const store = options.store ?? connectionStatus;
  const queueWhileClosed = options.queueWhileClosed ?? true;
  const queue: Array<RoomMessage<S>> = [];
  let status: ConnectionStatus = "connecting";
  let closed = false;

  function set(next: ConnectionStatus) {
    status = next;
    store.report(options.name, next);
  }

  store.report(options.name, status);
  const socket = options.connect({
    heartbeat: "wake",
    releaseHiddenAfter: options.releaseHiddenAfter ?? RELEASE_HIDDEN_AFTER_MS,
  });
  const unbind = [
    socket.on("close", (event) => {
      if (isRefusal(event.code)) {
        set("refused");
        socket.close();
      }
    }),
    socket.on("status", (next) => {
      if (closed || status === "refused" || next.state === "closed") {
        return;
      }
      set(next.state);
      if (next.state === "open") {
        options.onOpen?.(socket);
        for (const message of queue.splice(0)) {
          socket.send(message);
        }
      }
    }),
  ];

  return {
    send(message) {
      if (status === "open") {
        socket.send(message);
        return;
      }
      if (queueWhileClosed) {
        queue.push(message);
        if (queue.length > MAX_QUEUED) {
          queue.shift();
        }
      }
    },
    get status() {
      return status;
    },
    close() {
      closed = true;
      for (const off of unbind) {
        off();
      }
      socket.close();
      queue.length = 0;
      store.remove(options.name);
    },
  };
}
