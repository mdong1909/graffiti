import { connectInTurn } from "@graffiti/shared/cloudflare-access/connect-in-turn.ts";
import type {
  ConnectFailure,
  ConnectRun,
} from "@graffiti/shared/cloudflare-access/connect-in-turn.ts";
import type {
  AccessConnectionsOf,
  AccessCredentialSource,
  AccessServices,
} from "@graffiti/shared/cloudflare-access/index.ts";
import { z } from "zod";

export type { AccessConnectionsOf, AccessCredentialSource, ConnectFailure, ConnectRun };

/**
 * The browser side of connecting Access services: the Access CLI popup flow against the routes
 * `connectRoutes` (`/server`) serves, and a store of connections changed since the page loaded.
 * No React and no UI; the app draws its own prompts.
 */

const StartResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("connected") }),
  z.object({ status: z.literal("auth_required"), authUrl: z.string() }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

const PollResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending") }),
  z.object({ status: z.literal("connected") }),
  z.object({ status: z.literal("expired") }),
  z.object({ status: z.literal("error"), message: z.string() }),
]);

export type AccessConnectOutcome = { ok: true } | { ok: false; message: string };

/** Moments in a sign-in, for the app's telemetry. */
export type AccessConnectEvent = "start" | "done" | "failed";

export interface AccessConnectOptions<Services extends AccessServices> {
  /** The app's service registry, for each service's label in messages. */
  services: Services;
  /** Prefixes the popup window's name, so the app's popups reuse one another. Like `my-app`. */
  popupPrefix: string;
  /** Where the service's connect routes live. Defaults to `/api/access/<service>/connect`. */
  connectPath?: ((service: string) => string) | undefined;
  /** Called as each sign-in starts and ends. */
  onEvent?: ((event: AccessConnectEvent, service: keyof Services & string) => void) | undefined;
}

const POLL_INTERVAL_MS = 1500;
const MAX_POLL_ATTEMPTS = 60;
/**
 * How long one service may take in `connectAccessServices` before the rest go on without it. A
 * service Access refuses never answers, and it shouldn't hold up the others for the whole poll.
 */
const SERVICE_TIMEOUT_MS = 60_000;

/** The run `connectAccessServices` resolves to. */
export type AccessConnectRun<Id extends string> = ConnectRun<Id> &
  (
    | { ok: true }
    | {
        ok: false;
        /** @deprecated Read `failed`, which lists every service that didn't connect. */
        service: Id;
        /** @deprecated Read `failed`, which says why each service didn't connect. */
        message: string;
      }
  );

/** Where `connectAccessServices` is, for each service as it starts and ends. */
export type AccessConnectStepState = "connecting" | "connected" | "failed";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function closePopup(popup: Window | null): void {
  try {
    if (popup && !popup.closed) {
      popup.close();
    }
  } catch {
    // Ignore cross-origin window close errors.
  }
}

/** Where the opening window sits, in the screen coordinates `window.open` takes. */
export interface PopupOpener {
  screenX: number;
  screenY: number;
  outerWidth: number;
  outerHeight: number;
}

/** The part of the opener's screen windows may use. `availLeft` and `availTop` aren't standard. */
export interface PopupScreen {
  availLeft?: number | undefined;
  availTop?: number | undefined;
  availWidth: number;
  availHeight: number;
}

const POPUP_SIZE = { width: 520, height: 680 };

/** `value`, rounded and held between `min` and `min + room`. */
function clamp(value: number, min: number, room: number): number {
  return Math.round(Math.max(min, Math.min(value, min + room)));
}

/**
 * `window.open` features for a popup centered over the opener and kept on its screen. Without
 * `left` and `top`, Chrome puts a popup at the screen's left edge. Chrome clamps a position off
 * the opener's screen back onto it anyway; clamping here keeps the popup whole on that screen in
 * any browser. Leaves the position out when the opener's isn't known.
 */
export function popupFeatures(
  opener: PopupOpener,
  screen: PopupScreen,
  size: { width: number; height: number } = POPUP_SIZE,
): string {
  const width = Math.min(size.width, screen.availWidth);
  const height = Math.min(size.height, screen.availHeight);
  const features = `popup,width=${width},height=${height}`;
  const known = [opener.screenX, opener.screenY, opener.outerWidth, opener.outerHeight].every(
    Number.isFinite,
  );
  if (!known || opener.outerWidth <= 0 || opener.outerHeight <= 0) {
    return features;
  }
  const availLeft = screen.availLeft ?? 0;
  const availTop = screen.availTop ?? 0;
  const left = clamp(
    opener.screenX + (opener.outerWidth - width) / 2,
    availLeft,
    screen.availWidth - width,
  );
  const top = clamp(
    opener.screenY + (opener.outerHeight - height) / 2,
    availTop,
    screen.availHeight - height,
  );
  return `${features},left=${left},top=${top}`;
}

/** `screen` with the non-standard `availLeft` and `availTop` Chrome and Firefox add. */
const ExtendedScreenSchema = z.object({
  availLeft: z.number().optional(),
  availTop: z.number().optional(),
});

function openPopup(name: string): Window | null {
  const { availWidth, availHeight } = window.screen;
  const { availLeft, availTop } = ExtendedScreenSchema.catch({}).parse({
    availLeft: "availLeft" in window.screen ? window.screen.availLeft : undefined,
    availTop: "availTop" in window.screen ? window.screen.availTop : undefined,
  });
  return window.open(
    "about:blank",
    name,
    popupFeatures(window, { availLeft, availTop, availWidth, availHeight }),
  );
}

const defaultConnectPath = (service: string) => `/api/access/${service}/connect`;

export function createAccessConnect<const Services extends AccessServices>(
  options: AccessConnectOptions<Services>,
) {
  type Id = keyof Services & string;
  const { popupPrefix, onEvent } = options;
  // Keyed by the registry's own ids, not `AccessServices`' string index, so a read is defined.
  const servicesById: { readonly [ServiceId in Id]: Services[ServiceId] } = options.services;
  const connectPath = options.connectPath ?? defaultConnectPath;

  /** Signs in to `service`, telling `onEvent` of the attempt and how it ended. */
  async function signIn(
    service: Id,
    popup: Window | null,
    signal?: AbortSignal,
  ): Promise<AccessConnectOutcome> {
    onEvent?.("start", service);
    const outcome = await signInQuietly(service, popup, signal);
    onEvent?.(outcome.ok ? "done" : "failed", service);
    return outcome;
  }

  /**
   * Runs one service's sign-in in `popup`, sending it to the service's Access login and waiting
   * for the server to see the token. Leaves the popup open for whoever opened it to close or
   * reuse. Stops once `signal` aborts.
   */
  async function signInQuietly(
    service: Id,
    popup: Window | null,
    signal?: AbortSignal,
  ): Promise<AccessConnectOutcome> {
    const { label } = servicesById[service];
    const connectUrl = connectPath(service);

    try {
      const startRes = await fetch(connectUrl, {
        method: "POST",
        signal: signal ?? null,
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const parsedStart = StartResponseSchema.safeParse(await startRes.json().catch(() => null));
      if (!startRes.ok || !parsedStart.success) {
        return { ok: false, message: `Couldn’t start ${label} sign-in.` };
      }

      if (parsedStart.data.status === "connected") {
        return { ok: true };
      }
      if (parsedStart.data.status === "error") {
        return { ok: false, message: parsedStart.data.message };
      }

      if (popup && !popup.closed) {
        popup.location.href = parsedStart.data.authUrl;
      } else {
        window.open(parsedStart.data.authUrl, "_blank", "noopener,noreferrer");
      }

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
        await sleep(POLL_INTERVAL_MS);
        if (signal?.aborted) {
          return { ok: false, message: `${label} sign-in was stopped.` };
        }
        // Closing the window gives up; otherwise a chain would wait out each sign-in's timeout.
        if (popup?.closed) {
          return { ok: false, message: `${label} sign-in window was closed.` };
        }

        const pollRes = await fetch(connectUrl, {
          signal: signal ?? null,
          credentials: "same-origin",
          headers: { Accept: "application/json" },
        });
        const parsedPoll = PollResponseSchema.safeParse(await pollRes.json().catch(() => null));
        if (!parsedPoll.success) {
          continue;
        }
        if (parsedPoll.data.status === "connected") {
          return { ok: true };
        }
        if (parsedPoll.data.status === "expired") {
          return { ok: false, message: `${label} sign-in timed out. Try again.` };
        }
        if (parsedPoll.data.status === "error") {
          return { ok: false, message: parsedPoll.data.message };
        }
      }

      return { ok: false, message: `${label} sign-in timed out. Try again.` };
    } catch {
      // The app's own connect route didn't answer (offline, or aborted for taking too long).
      return { ok: false, message: `Couldn’t reach the server to connect ${label}. Try again.` };
    }
  }

  /** Forgets the user's own token for `service`. Returns false if the server refused. */
  async function disconnectAccessService(service: Id): Promise<boolean> {
    try {
      const response = await fetch(connectPath(service), {
        method: "DELETE",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /** Local dev: uses the `cloudflared` token for `service` again. Returns false if refused. */
  async function switchToCloudflared(service: Id): Promise<boolean> {
    try {
      const response = await fetch(connectPath(service), {
        method: "PUT",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Connects the signed-in user to `service` via the Cloudflare Access CLI popup flow. Must be
   * called from a click handler so the popup opens synchronously before any async fetch.
   */
  async function connectAccessService(
    service: Id,
    {
      reconnect = false,
    }: {
      /** Forget the current token first, so a fresh sign-in starts. */ reconnect?: boolean;
    } = {},
  ): Promise<AccessConnectOutcome> {
    const popup = openPopup(`${popupPrefix}-${service}-auth`);
    if (reconnect && !(await disconnectAccessService(service))) {
      closePopup(popup);
      return { ok: false, message: `Couldn’t disconnect ${servicesById[service].label}.` };
    }
    const outcome = await signIn(service, popup);
    closePopup(popup);
    return outcome;
  }

  /**
   * Connects several services one after another in a single popup, so connecting them all is
   * one click rather than one per service. Each stands on its own: one that fails, or takes
   * longer than a minute, is recorded and the next one starts. Closing the popup stops the rest,
   * since a new one can only open from a click. Resolves to what connected and what didn't, with
   * each failure's reason. `onStep` runs as each starts and ends, with the reason when it failed.
   * Must be called from a click handler, like `connectAccessService`.
   */
  async function connectAccessServices(
    serviceIds: ReadonlyArray<Id>,
    onStep: (service: Id, state: AccessConnectStepState, message?: string) => void,
  ): Promise<AccessConnectRun<Id>> {
    const popup = openPopup(`${popupPrefix}-access-auth`);
    try {
      const run = await connectInTurn<Id>({
        services: serviceIds,
        attempt: (service, signal) => signIn(service, popup, signal),
        timeoutMs: SERVICE_TIMEOUT_MS,
        timedOut: (service) =>
          `${servicesById[service].label} didn’t finish signing in within a minute.`,
        stopped: () => (popup?.closed ? "Not tried: the sign-in window was closed." : null),
        onStep: (step) =>
          onStep(step.service, step.state, step.state === "failed" ? step.message : undefined),
      });
      const [first] = run.failed;
      return first
        ? { ...run, ok: false, service: first.service, message: first.message }
        : { ...run, ok: true };
    } finally {
      closePopup(popup);
    }
  }

  return {
    connectAccessService,
    connectAccessServices,
    disconnectAccessService,
    switchToCloudflared,
  };
}

/** Connections changed since the page loaded; `null` means disconnected. */
export type ConnectionChanges<Id extends string> = Partial<
  Record<Id, AccessCredentialSource | null>
>;

/**
 * Connections changed since the page loaded, so the UI keeps up without a reload. Each change
 * replaces the snapshot, so React's `useSyncExternalStore(subscribe, getSnapshot,
 * getServerSnapshot)` (and the React Compiler) see it as a new input.
 */
export function createConnectionChanges<Id extends string>() {
  let changes: ConnectionChanges<Id> = {};
  const nothingChanged: ConnectionChanges<Id> = {};
  const listeners = new Set<() => void>();
  return {
    note: (service: Id, source: AccessCredentialSource | null): void => {
      changes = { ...changes, [service]: source };
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): ConnectionChanges<Id> => changes,
    getServerSnapshot: (): ConnectionChanges<Id> => nothingChanged,
  };
}

/**
 * How the person reaches each of `ids` now: what the page loaded with, overridden by any change
 * since. A service that isn't connected is left out.
 */
export function currentConnections<Id extends string>(
  ids: ReadonlyArray<Id>,
  loaded: AccessConnectionsOf<Id>,
  changed: ConnectionChanges<Id>,
): AccessConnectionsOf<Id> {
  const result: AccessConnectionsOf<Id> = {};
  for (const id of ids) {
    const source = id in changed ? changed[id] : loaded[id];
    if (source) {
      result[id] = source;
    }
  }
  return result;
}
