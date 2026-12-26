import { ONE_SECOND } from "@graffiti/shared/constants/time.ts";
import { useEffect, useEffectEvent, useRef } from "react";

import { checkWhileVisible } from "./checkWhileVisible.ts";

const REFRESH_EVERY = 30 * ONE_SECOND;
const MIN_GAP = 5 * ONE_SECOND;

/**
 * Reads again what other people may have changed: every 30 seconds unless told otherwise, and when someone comes back to the tab. One that
 * fails is left for the next, since what's shown is still there.
 */
export const useRefreshWhileVisible = (refresh: () => Promise<unknown>, every = REFRESH_EVERY) => {
  const isRefreshing = useRef(false);

  const check = useEffectEvent(async () => {
    if (isRefreshing.current) {
      return;
    }

    isRefreshing.current = true;
    await refresh().catch(() => {});
    isRefreshing.current = false;
  });

  useEffect(
    () =>
      checkWhileVisible({
        page: document,
        every,
        minGap: MIN_GAP,
        check: () => void check(),
      }),
    [every],
  );
};
