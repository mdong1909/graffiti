import { ONE_SECOND } from "@graffiti/shared/constants/time.ts";
import { useEffect, useEffectEvent, useRef } from "react";

import { checkWhileVisible } from "./checkWhileVisible.ts";

const REFRESH_EVERY = 30 * ONE_SECOND;
const MIN_GAP = 5 * ONE_SECOND;

/**
 * Reads again what other people may have changed: every 30 seconds unless told otherwise, and when someone comes back to the tab. One that
 * fails is left for the next, since what's shown is still there. `null` stops it, for what can't change any more.
 * `alsoHidden` keeps it going in a background tab.
 */
export const useRefreshWhileVisible = (
  refresh: () => Promise<unknown>,
  every: number | null = REFRESH_EVERY,
  { alsoHidden = false }: { alsoHidden?: boolean } = {},
) => {
  const isRefreshing = useRef(false);

  const check = useEffectEvent(async () => {
    if (isRefreshing.current) {
      return;
    }

    isRefreshing.current = true;
    await refresh().catch(() => {});
    isRefreshing.current = false;
  });

  useEffect(() => {
    if (every === null) {
      return;
    }

    return checkWhileVisible({
      page: document,
      every,
      // Well under `every`, or a timer that fires a little early would skip its turn.
      minGap: Math.min(MIN_GAP, every / 2),
      alsoHidden,
      check: () => void check(),
    });
  }, [every, alsoHidden]);
};
