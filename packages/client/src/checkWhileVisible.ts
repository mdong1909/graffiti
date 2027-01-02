type PageVisibility = Pick<
  Document,
  "visibilityState" | "addEventListener" | "removeEventListener"
>;

type CheckWhileVisibleOptions = {
  page: PageVisibility;
  /** In ms. */
  every: number;
  /** Switching back and forth between tabs checks no more often than this, in ms. */
  minGap: number;
  check: () => void;
};

/** Runs `check` on a timer and when someone comes back to the tab, never while it's hidden. Returns what stops it. */
export const checkWhileVisible = ({ page, every, minGap, check }: CheckWhileVisibleOptions) => {
  let lastCheckedAt = Date.now();

  const checkIfDue = () => {
    if (page.visibilityState !== "visible" || Date.now() - lastCheckedAt < minGap) {
      return;
    }

    lastCheckedAt = Date.now();
    check();
  };

  const timer = setInterval(checkIfDue, every);
  page.addEventListener("visibilitychange", checkIfDue);

  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", checkIfDue);
  };
};
