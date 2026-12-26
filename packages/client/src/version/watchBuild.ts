import { ONE_MINUTE, ONE_SECOND } from "@graffiti/shared/constants/time.ts";

import { checkWhileVisible } from "../checkWhileVisible.ts";

const CHECK_EVERY = 2 * ONE_MINUTE;

/** Switching back and forth between tabs asks no more often than this. */
const MIN_GAP = 30 * ONE_SECOND;

/**
 * Asks which build the server is running every two minutes, and when someone comes back to the tab, and hands each
 * answer to `onBuild`. A hidden tab doesn't ask. Returns what stops it.
 */
export const watchBuild = ({
  page,
  fetchBuild,
  onBuild,
}: {
  page: Parameters<typeof checkWhileVisible>[0]["page"];
  /** The build the server is running, or null when it can't say (offline, mid-deploy). */
  fetchBuild: () => Promise<string | null>;
  onBuild: (build: string) => void;
}) => {
  let isStopped = false;

  const ask = async () => {
    const build = await fetchBuild().catch(() => null);

    if (build !== null && !isStopped) {
      onBuild(build);
    }
  };

  const stopChecking = checkWhileVisible({
    page,
    every: CHECK_EVERY,
    minGap: MIN_GAP,
    check: () => void ask(),
  });

  return () => {
    isStopped = true;
    stopChecking();
  };
};
