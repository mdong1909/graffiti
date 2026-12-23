/**
 * Photos that failed to load in this tab, so a person whose photo won't load is asked for once
 * rather than by every avatar that mounts for them. Kept by the photo's full URL: each size is
 * fetched and cached on its own, so one can fail while another loads, and a new version (`v=`)
 * is a new URL and is tried.
 *
 * A failure is kept only for a while, longer each time the same photo fails again, then
 * forgotten so the photo is tried again: one slow or failed load must not leave someone on their
 * initials for the rest of the tab's life. Only a photo the server says doesn't exist (a 404) is
 * kept for good. An image's error doesn't say why it failed, so a failure asks the server once.
 */
export type FailedPhotos = {
  has: (src: string) => boolean;
  add: (src: string) => void;
  /** Calls `listener` when a photo newly fails, or is to be tried again; returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void;
};

export type FailedPhotosSetup = {
  /**
   * Whether a failure means anything: one while offline is the network's, not the photo's, so
   * it isn't kept and the photo is tried again once the next avatar mounts.
   */
  isOnline?: (() => boolean) | undefined;
  /** The HTTP status the photo's URL answers with now, or null when it can't be told. */
  status?: ((src: string) => Promise<number | null>) | undefined;
};

/** How long a photo's first failure is kept before it's tried again. */
export const PHOTO_RETRY_MS = 30_000;

/** The longest a failure is kept, however often the photo has failed. */
export const PHOTO_RETRY_MAX_MS = 10 * 60_000;

export function createFailedPhotos({
  isOnline = () => true,
  status = async () => null,
}: FailedPhotosSetup = {}): FailedPhotos {
  /** Photos that don't exist, kept for good. */
  const missing = new Set<string>();
  /** Photos that failed for another reason: until when, and how many times in a row. */
  const failing = new Map<string, { until: number; times: number }>();
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  const isFailing = (src: string) => (failing.get(src)?.until ?? 0) > Date.now();
  return {
    has: (src) => missing.has(src) || isFailing(src),
    add: (src) => {
      if (missing.has(src) || isFailing(src) || !isOnline()) {
        return;
      }
      const times = (failing.get(src)?.times ?? 0) + 1;
      const wait = Math.min(PHOTO_RETRY_MS * 2 ** (times - 1), PHOTO_RETRY_MAX_MS);
      failing.set(src, { until: Date.now() + wait, times });
      notify();
      // Mounted avatars try again once the wait is over.
      setTimeout(notify, wait);
      void status(src).then((code) => {
        if (code === 404) {
          missing.add(src);
          failing.delete(src);
        }
      });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Asks the server what a photo's URL answers with, without keeping the photo. */
async function photoStatus(src: string): Promise<number | null> {
  try {
    const response = await fetch(src, { credentials: "same-origin" });
    await response.body?.cancel();
    return response.status;
  } catch {
    return null;
  }
}

/** This tab's failed photos. */
export const failedPhotos = createFailedPhotos({
  isOnline: () => typeof navigator === "undefined" || navigator.onLine,
  status: photoStatus,
});
