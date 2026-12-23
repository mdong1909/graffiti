import { useNavigation } from "@void/react";
import { useEffect, useSyncExternalStore } from "react";

import { useFateOperations } from "../fate/activity.ts";
import { isRefreshingPage } from "./wait.ts";

interface PageProgress {
  /** A navigation started and the page it brought hasn't been noted as landed yet. */
  navigating: boolean;
  /** When the last navigation's page landed, in `performance.now()` time. */
  settledAt: number | null;
  /** The page just landed and may not have sent its requests yet: fate batches them. */
  landing: boolean;
}

/** How long a page that just landed has to send its requests. */
const LANDING_MS = 100;

/** One per tab, beside the router it follows. */
let progress: PageProgress = { navigating: false, settledAt: null, landing: false };
const listeners = new Set<() => void>();

function update(next: PageProgress) {
  progress = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getProgress = () => progress;
const SERVER_PROGRESS: PageProgress = { navigating: false, settledAt: null, landing: false };
const getServerProgress = () => SERVER_PROGRESS;

/**
 * Whether the app is busy with the page: a navigation or form submission on its way, or the
 * page just arrived and still refreshing what it showed from fate's cache. The header's sweep,
 * the logo and `<main aria-busy>` all follow it, so a page drawn from the cache never hides
 * that newer data is coming.
 */
export function usePageBusy(): boolean {
  const { state } = useNavigation();
  const operations = useFateOperations();
  const { navigating, settledAt, landing } = useSyncExternalStore(
    subscribe,
    getProgress,
    getServerProgress,
  );
  useEffect(() => {
    if (state !== "idle") {
      if (!progress.navigating) {
        update({ ...progress, navigating: true });
      }
    } else if (progress.navigating) {
      // Noted as the page lands, so its own requests can be told from later ones. Until
      // then it counts as still navigating, so the sweep doesn't stop and start again. A
      // full page load came with its data, so there's nothing to refresh then.
      update({ navigating: false, settledAt: performance.now(), landing: true });
      const timeout = setTimeout(() => update({ ...progress, landing: false }), LANDING_MS);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [state]);
  return state !== "idle" || navigating || landing || isRefreshingPage(operations, settledAt);
}
