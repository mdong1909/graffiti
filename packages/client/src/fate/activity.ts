import { useSyncExternalStore } from "react";
import { useFateClient } from "react-fate";

/**
 * What fate is fetching right now, and how long each kind of request usually takes, so loading
 * states can say more than "loading". fate reports each request it makes (`client.onOperation`,
 * which reads its cache answers never reach), and `useTrackFateActivity` listens to the page's
 * client. Durations are kept in localStorage, per kind of request (its kind, its type or root, and
 * the fields it selects), as a moving average.
 *
 * `createFateActivity` holds all of that for the storage and clock it's given; the browser's
 * instance uses localStorage and `performance.now()`, and the exports below read it. There's none
 * on the server, where nothing is tracked.
 */

export interface FateOperation {
  /** "byId", "list", "query"… */
  kind: string;
  /** The type for `byId` and lists ("ChatConversation"), else the root ("viewer"). */
  type: string;
  select: ReadonlyArray<string>;
  /** Which kind of request it is, for its usual duration. */
  key: string;
  /** `performance.now()` when it was sent. */
  started: number;
}

/** What a loading state waits on: a type or root, and optionally a field it must select. */
export interface FateMatch {
  type: string;
  field?: string | undefined;
}

const STORAGE_KEY = "graffiti-fate-timing-v3";
/**
 * Faster answers aren't recorded: they never show a loading state, and averaging them in would
 * make every real wait look longer than usual.
 */
const MIN_RECORDED_MS = 300;
/** How much a new duration moves the average. */
const WEIGHT = 0.3;

/** The page's fate client, as far as tracking it needs. */
type OperationSource = Pick<ReturnType<typeof useFateClient>, "onOperation">;

/** What a tracker keeps its timings in. */
export type TimingStorage = Pick<Storage, "getItem" | "setItem">;

export interface FateActivity {
  /** Records what `client` fetches, each request until its answer arrives. Once per client. */
  follow: (client: OperationSource) => void;
  /** Every fate operation in flight. */
  operations: () => ReadonlyArray<FateOperation>;
  /** How long requests of this kind have taken lately, in milliseconds, if any have finished. */
  usualDuration: (key: string) => number | null;
  /** Calls `listener` whenever the operations in flight change. */
  subscribe: (listener: () => void) => () => void;
}

export function createFateActivity({
  storage,
  now,
}: {
  storage: TimingStorage;
  now: () => number;
}): FateActivity {
  let active: ReadonlyArray<FateOperation> = [];
  let timings: Record<string, number> | null = null;
  const listeners = new Set<() => void>();
  const followed = new WeakSet<object>();

  const emit = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const readTimings = (): Record<string, number> => {
    if (timings) {
      return timings;
    }
    try {
      const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}");
      timings =
        parsed && typeof parsed === "object"
          ? Object.fromEntries(
              Object.entries(parsed).filter(
                (entry): entry is [string, number] => typeof entry[1] === "number",
              ),
            )
          : {};
    } catch {
      timings = {};
    }
    return timings;
  };

  const recordTiming = (key: string, ms: number) => {
    if (ms < MIN_RECORDED_MS) {
      return;
    }
    const all = readTimings();
    const previous = all[key];
    all[key] = Math.round(previous === undefined ? ms : previous + (ms - previous) * WEIGHT);
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Full or blocked storage only costs the estimate.
    }
  };

  return {
    follow: (client) => {
      if (followed.has(client)) {
        return;
      }
      followed.add(client);
      client.onOperation(({ kind, name, select }) => {
        const operation: FateOperation = {
          kind,
          type: name,
          select,
          key: `${kind} ${name}(${select.toSorted().join(",")})`,
          started: now(),
        };
        active = [...active, operation];
        emit();
        return ({ error }) => {
          active = active.filter((other) => other !== operation);
          if (error === undefined) {
            recordTiming(operation.key, now() - operation.started);
          }
          emit();
        };
      });
    },
    operations: () => active,
    usualDuration: (key) => readTimings()[key] ?? null,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Storage that keeps nothing, where the browser's localStorage can't be reached. */
const NO_STORAGE: TimingStorage = { getItem: () => null, setItem: () => {} };

function browserStorage(): TimingStorage {
  try {
    return window.localStorage;
  } catch {
    return NO_STORAGE;
  }
}

const browser =
  typeof window === "undefined"
    ? null
    : createFateActivity({
        storage: browserStorage(),
        now: () => performance.now(),
      });

/**
 * Records what the page's fate client fetches, for loading states. `ShellProviders` calls it, right
 * inside the app's fate client. It starts as it renders, so the page's first reads count too.
 */
export function useTrackFateActivity(): void {
  browser?.follow(useFateClient());
}

/** How long requests of this kind have taken lately in this browser, if any have finished. */
export function usualDuration(key: string): number | null {
  return browser?.usualDuration(key) ?? null;
}

const NONE: ReadonlyArray<FateOperation> = [];
const none = () => NONE;
const subscribeToNothing = () => () => {};

/** Every fate operation in flight; none while rendering on the server. */
export function useFateOperations(): ReadonlyArray<FateOperation> {
  return useSyncExternalStore(
    browser?.subscribe ?? subscribeToNothing,
    browser?.operations ?? none,
    none,
  );
}

/** Whether an operation is for the type, and the field when given, that `match` names. */
export function operationMatches(operation: FateOperation, match: FateMatch): boolean {
  return (
    operation.type === match.type &&
    (match.field === undefined || operation.select.includes(match.field))
  );
}
