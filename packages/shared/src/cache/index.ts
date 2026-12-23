/**
 * The cache every server-side answer kept across requests goes through. It decides the things
 * each hand-written cache used to get wrong on its own:
 *
 * - **Who an answer is for.** `scope: "viewer"` keeps each viewer's answers apart, with the
 *   viewer in the key, so a caller can't forget it. `scope: "shared"` keeps one answer for
 *   everyone allowed to see it: every read passes `canRead`, checked hit or miss, and only what
 *   `share` accepts is stored. `scope: "public"` is for what's read without anyone's
 *   credentials (a public RSS feed): no viewer, no check.
 * - **How long.** One of the `TTL` tiers, or `ttlFor` for an answer that mustn't stay as long.
 * - **Failures.** A load that resolves `undefined` is a failure: never kept for anyone else,
 *   and remembered for the reader alone for `failureTtl`, so an outage doesn't hold up every
 *   page while it lasts.
 * - **Loads under way.** Shared only by lookups in the same request. A Worker can't settle one
 *   request's promise in another: a request awaiting I/O another request started hangs if
 *   that request is canceled. Settled answers are what's shared across requests.
 * - **How much.** At most `max` answers and about `maxBytes` of them; when either is reached,
 *   the answers read least recently go first.
 */

/**
 * How long answers are kept. Pick the shortest tier that saves the work: losing access, a page
 * restricted or a title changed shows within one TTL.
 */
export const TTL = {
  /** Answers that change by the minute and are read on every page: settings. */
  live: 30 * 1000,
  /** Answers asked for again within moments, by the homepage and other tabs: incidents, the bell, Jira searches. */
  short: 60 * 1000,
  /** The default, and the most for anything read as a person through a service with its own permissions (Confluence, Jira) and for access checks. */
  standard: 5 * 60 * 1000,
  /** Shared answers that change rarely and are the same for everyone: catalog entities, escalation policies. */
  long: 60 * 60 * 1000,
  /** Shared answers that hardly ever change: who a Confluence user key is. */
  day: 24 * 60 * 60 * 1000,
} as const;

/** Something that lives exactly as long as one request, like an object kept in Void's `requestLocal()`. */
export type RequestHandle = WeakKey;

/**
 * Whose answers a cache keeps: each viewer's own, one for everyone allowed to see it, or one
 * for anyone (read without credentials).
 */
export type CacheScope = "viewer" | "shared" | "public";

/** Most answers a cache keeps unless it says otherwise. */
export const DEFAULT_MAX = 5000;
/** About how much a cache keeps unless it says otherwise: 4 MB, measured as JSON. */
export const DEFAULT_MAX_BYTES = 4 * 1024 * 1024;

interface BaseCacheOptions<T> {
  /** Names it in errors and warnings: `"jira.incidents"`. */
  name?: string | undefined;
  /** How long an answer is kept: a `TTL` tier. */
  ttl: number;
  /** How long this answer is kept, when it shouldn't be kept as long as `ttl` (0 to not keep it). */
  ttlFor?: ((value: T) => number) | undefined;
  /** How long a reader's failure answers at once rather than loading again. Off when unset. */
  failureTtl?: number | undefined;
  /** Most answers kept (`DEFAULT_MAX`); past it, the one read least recently goes. */
  max?: number | undefined;
  /**
   * About how much is kept (`DEFAULT_MAX_BYTES`); past it, the answers read least recently go.
   * An answer larger than this alone is handed to its reader and not kept. `Infinity` turns
   * measuring off.
   */
  maxBytes?: number | undefined;
  /** An answer's size in bytes, when its JSON length isn't a fair guess. */
  sizeOf?: ((value: T) => number) | undefined;
  /** The current request, for sharing loads within it (an object kept in Void's `requestLocal()`). */
  requestScope: () => RequestHandle | undefined;
  now?: (() => number) | undefined;
}

export interface ViewerCacheOptions<T> extends BaseCacheOptions<T> {
  scope: "viewer";
}

export interface SharedCacheOptions<T> extends BaseCacheOptions<T> {
  scope: "shared";
  /** Whether an answer may be kept for everyone. Defaults to all of them. */
  share?: ((value: T) => boolean) | undefined;
}

export interface PublicCacheOptions<T> extends BaseCacheOptions<T> {
  scope: "public";
}

export type CacheOptions<T> = ViewerCacheOptions<T> | SharedCacheOptions<T> | PublicCacheOptions<T>;

export interface CacheRead<T> {
  /** Who's reading: their user id. */
  viewer: string;
  key: string;
  /**
   * Whether `viewer` may read this answer now; checked on every read, hit or miss. Required for
   * a shared cache, where it's what stops an answer reaching someone who couldn't fetch it.
   */
  canRead?: (() => Promise<boolean>) | undefined;
  /**
   * Fetches the answer: `undefined` for a failure, which isn't kept. `stale` is the answer last
   * kept, once it has expired, for revalidating with an ETag.
   */
  load: (stale: T | undefined) => Promise<T | undefined>;
}

export interface SharedCacheRead<T> extends CacheRead<T> {
  canRead: () => Promise<boolean>;
}

export interface PublicCacheRead<T> {
  key: string;
  load: (stale: T | undefined) => Promise<T | undefined>;
}

export interface ServerCache<T> {
  /** The answer, kept or loaded; `undefined` when the reader may not have it or it failed. */
  get(read: CacheRead<T>): Promise<T | undefined>;
  /** Keeps `value` under `key` as `viewer` sees it, e.g. under a second key a load also answers. */
  set(viewer: string, key: string, value: T): void;
}

/** A shared cache: every read says whether its reader may see the answer. */
export interface SharedCache<T> extends ServerCache<T> {
  get(read: SharedCacheRead<T>): Promise<T | undefined>;
}

/** A cache of what's read without credentials: no viewer, no access check. */
export interface PublicCache<T> {
  get(read: PublicCacheRead<T>): Promise<T | undefined>;
  set(key: string, value: T): void;
}

interface Entry<T> {
  value: T;
  expires: number;
  size: number;
}

/** An answer's size as JSON, a fair guess at what it holds in memory. */
function jsonSize(value: unknown): number {
  try {
    return (JSON.stringify(value) ?? "").length;
  } catch {
    return 0;
  }
}

export function createCache<T>(options: PublicCacheOptions<T>): PublicCache<T>;
export function createCache<T>(options: SharedCacheOptions<T>): SharedCache<T>;
export function createCache<T>(options: ViewerCacheOptions<T>): ServerCache<T>;
export function createCache<T>(options: CacheOptions<T>): ServerCache<T>;
export function createCache<T>(options: CacheOptions<T>): ServerCache<T> | PublicCache<T> {
  const {
    name,
    scope,
    ttl,
    ttlFor,
    failureTtl,
    max = DEFAULT_MAX,
    maxBytes = DEFAULT_MAX_BYTES,
    sizeOf = jsonSize,
    requestScope,
    now = () => Date.now(),
  } = options;
  const share = options.scope === "shared" ? options.share : undefined;
  const label = name ? ` (${name})` : "";
  const measured = Number.isFinite(maxBytes);
  /** Kept answers, least recently read first: a read moves its answer to the end. */
  const entries = new Map<string, Entry<T>>();
  let bytes = 0;
  /** When each reader's last load of each key failed. Per reader, except in a public cache. */
  const failures = new Map<string, number>();
  const loads = createPerRequestLoads<T | undefined>(requestScope);
  let warnedTooLarge = false;

  const keyFor = (viewer: string, key: string) => (scope === "viewer" ? `${viewer}\n${key}` : key);
  const failureKeyFor = (viewer: string, key: string) =>
    scope === "public" ? key : `${viewer}\n${key}`;

  function forget(cacheKey: string) {
    const entry = entries.get(cacheKey);
    if (entry) {
      entries.delete(cacheKey);
      bytes -= entry.size;
    }
  }

  function keep(cacheKey: string, value: T) {
    forget(cacheKey);
    if (share && !share(value)) {
      return;
    }
    const lifetime = ttlFor?.(value) ?? ttl;
    if (lifetime <= 0) {
      return;
    }
    const size = measured ? sizeOf(value) : 0;
    if (size > maxBytes) {
      if (!warnedTooLarge) {
        warnedTooLarge = true;
        // oxlint-disable-next-line no-console -- an answer too large to keep is worth seeing in logs
        console.warn(
          `A cache${label} didn't keep an answer of about ${size} bytes, over its maxBytes of ${maxBytes}. Raise maxBytes if it should be kept.`,
        );
      }
      return;
    }
    entries.set(cacheKey, { value, expires: now() + lifetime, size });
    bytes += size;
    for (const [oldest, entry] of entries) {
      if (entries.size <= max && bytes <= maxBytes) {
        break;
      }
      entries.delete(oldest);
      bytes -= entry.size;
    }
  }

  function failedRecently(failureKey: string): boolean {
    const at = failures.get(failureKey);
    return failureTtl !== undefined && at !== undefined && now() - at < failureTtl;
  }

  function noteFailure(failureKey: string) {
    if (failureTtl === undefined) {
      return;
    }
    failures.delete(failureKey);
    failures.set(failureKey, now());
    for (const oldest of failures.keys()) {
      if (failures.size <= max) {
        break;
      }
      failures.delete(oldest);
    }
  }

  async function load(
    cacheKey: string,
    failureKey: string,
    run: CacheRead<T>["load"],
    stale: T | undefined,
  ): Promise<T | undefined> {
    if (failedRecently(failureKey)) {
      return undefined;
    }
    const value = await run(stale);
    if (value === undefined) {
      noteFailure(failureKey);
    } else {
      failures.delete(failureKey);
      keep(cacheKey, value);
    }
    return value;
  }

  async function read(viewer: string, key: string, run: CacheRead<T>["load"]) {
    const cacheKey = keyFor(viewer, key);
    const entry = entries.get(cacheKey);
    if (entry && entry.expires > now()) {
      // Read most recently now, so it's the last to go.
      entries.delete(cacheKey);
      entries.set(cacheKey, entry);
      return entry.value;
    }
    const failureKey = failureKeyFor(viewer, key);
    // Keyed by viewer too (but in a public cache), so different viewers never share a load.
    return await loads(failureKey, () => load(cacheKey, failureKey, run, entry?.value));
  }

  if (scope === "public") {
    const publicCache: PublicCache<T> = {
      get: ({ key, load: run }) => read("", key, run),
      set: (key, value) => keep(key, value),
    };
    return publicCache;
  }

  const cache: ServerCache<T> = {
    async get({ viewer, key, canRead, load: run }) {
      if (scope === "shared" && !canRead) {
        throw new Error(
          `A shared cache${label} needs \`canRead\` on every read: pass a check that this viewer may see the answer, like whether they can use the service. For data read without credentials, use \`scope: "public"\`.`,
        );
      }
      if (canRead && !(await canRead())) {
        return undefined;
      }
      return await read(viewer, key, run);
    },
    set(viewer, key, value) {
      keep(keyFor(viewer, key), value);
    },
  };
  return cache;
}

/**
 * Loads under way, shared only by lookups in the same request (rule above). For a cache that
 * keeps its own answers and only needs the load shared; `requestScope` gives the current
 * request, and with none every lookup loads on its own.
 */
export function createPerRequestLoads<T>(requestScope: () => RequestHandle | undefined) {
  const loading = new WeakMap<RequestHandle, Map<string, Promise<T>>>();
  return function share(key: string, load: () => Promise<T>): Promise<T> {
    const request = requestScope();
    if (!request) {
      return load();
    }
    let pending = loading.get(request);
    if (!pending) {
      pending = new Map();
      loading.set(request, pending);
    }
    const found = pending.get(key);
    if (found) {
      return found;
    }
    const started = load();
    pending.set(key, started);
    // A settled load is forgotten, so a failure is tried again by the next lookup.
    started.finally(() => pending.delete(key)).catch(() => {});
    return started;
  };
}
