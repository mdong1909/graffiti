import { useEffect, useEffectEvent, useRef, useState } from "react";

const MINUTE = 60_000;

/** How many times a part asks once a minute before it asks less often. */
export const EVERY_MINUTE_TRIES = 5;

/** How long a part waits before asking again by itself, after `tries` that didn't work. */
export function partRetryDelay(tries: number): number {
  return tries < EVERY_MINUTE_TRIES ? MINUTE : 5 * MINUTE;
}

/** Asking again for a part of a page that couldn't be read, for whatever stands in its place. */
export interface PartRetry {
  /** Asks now, unless it's asking already. Settles once the answer is in, and never throws. */
  retry: () => Promise<void>;
  retrying: boolean;
  /** When it last came back without the part, or null before the first try. */
  tried: number | null;
  /** How long it waits before it asks by itself, or null when it only asks when someone does. */
  every: number | null;
}

/**
 * Asks again for a part that couldn't be read: when `retry` is called, and by itself, once a minute
 * at first and then every five, while the tab is in view. A tab that comes back into view after its
 * turn has passed asks then. `alone: false` only asks when someone does, for a failure that asking
 * again won't fix. `before` is how many tries came before this one was mounted.
 */
export function usePartRetry(
  ask: () => Promise<void>,
  { alone = true, before = 0 }: { alone?: boolean | undefined; before?: number | undefined } = {},
): PartRetry {
  const [tries, setTries] = useState(before);
  const [tried, setTried] = useState<number | null>(null);
  const [retrying, setRetrying] = useState(false);
  const running = useRef(false);

  const retry = async () => {
    if (running.current) {
      return;
    }
    running.current = true;
    setRetrying(true);
    try {
      await ask();
    } catch {
      // Still failing: what stands in the part's place stays.
    } finally {
      running.current = false;
      setRetrying(false);
      setTried(Date.now());
      setTries((count) => count + 1);
    }
  };

  const every = alone ? partRetryDelay(tries) : null;
  const askInView = useEffectEvent(() => {
    if (document.visibilityState === "visible") {
      void retry();
    }
  });
  useEffect(() => {
    if (every === null || retrying) {
      return;
    }
    const onVisible = () => askInView();
    const timer = setTimeout(() => {
      document.addEventListener("visibilitychange", onVisible);
      askInView();
    }, every);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [every, retrying, tries]);

  return { retry, retrying, tried, every };
}
