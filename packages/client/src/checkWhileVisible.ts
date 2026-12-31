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
  /** Keeps the timer going while the tab is hidden, for what shows in its title. */
  alsoHidden?: boolean;
  check: () => void;
};

/** Runs `check` on a timer and when someone comes back to the tab, not while it's hidden unless told to. Returns what stops it. */
export const checkWhileVisible = ({
  page,
  every,
  minGap,
  alsoHidden = false,
  check,
}: CheckWhileVisibleOptions) => {
  let lastCheckedAt = Date.now();

  const checkIfDue = () => {
    if (Date.now() - lastCheckedAt < minGap) {
      return;
    }

    lastCheckedAt = Date.now();
    check();
  };

  const checkIfVisible = () => {
    if (page.visibilityState === "visible") {
      checkIfDue();
    }
  };

  const timer = setInterval(alsoHidden ? checkIfDue : checkIfVisible, every);
  page.addEventListener("visibilitychange", checkIfVisible);

  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", checkIfVisible);
  };
};
