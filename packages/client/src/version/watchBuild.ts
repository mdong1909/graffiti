import { ONE_MINUTE, ONE_SECOND } from "@graffiti/shared/constants/time.ts";

const CHECK_EVERY = 2 * ONE_MINUTE;

/** Switching back and forth between tabs asks no more often than this. */
const MIN_GAP = 30 * ONE_SECOND;

type PageVisibility = Pick<
  Document,
  "visibilityState" | "addEventListener" | "removeEventListener"
>;

/**
 * Asks which build the server is running every two minutes, and when someone comes back to the tab, and hands each
 * answer to `onBuild`. A hidden tab doesn't ask. Returns what stops it.
 */
export const watchBuild = ({
  page,
  fetchBuild,
  onBuild,
}: {
  page: PageVisibility;
  /** The build the server is running, or null when it can't say (offline, mid-deploy). */
  fetchBuild: () => Promise<string | null>;
  onBuild: (build: string) => void;
}) => {
  let isStopped = false;
  let lastCheckedAt = Date.now();

  const ask = async () => {
    const build = await fetchBuild().catch(() => null);

    if (build !== null && !isStopped) {
      onBuild(build);
    }
  };

  const check = () => {
    if (page.visibilityState !== "visible" || Date.now() - lastCheckedAt < MIN_GAP) {
      return;
    }

    lastCheckedAt = Date.now();
    void ask();
  };

  const timer = setInterval(check, CHECK_EVERY);
  page.addEventListener("visibilitychange", check);

  return () => {
    isStopped = true;
    clearInterval(timer);
    page.removeEventListener("visibilitychange", check);
  };
};
