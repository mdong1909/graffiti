import { useEffect, useState } from "react";

/** `--graffiti-delay-busy` (`packages/ui/src/theme/motion.css`), which `loading.css` waits before the tree. Change both. */
const BUSY_DELAY_MS = 300;

/**
 * Whether something running has gone on long enough to look busy, so words can change along with a
 * button's icon and a quick action never flashes either.
 */
export const useLooksBusy = (isRunning: boolean): boolean => {
  const [isLate, setIsLate] = useState(false);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const timer = setTimeout(() => setIsLate(true), BUSY_DELAY_MS);

    return () => {
      clearTimeout(timer);
      setIsLate(false);
    };
  }, [isRunning]);

  return isRunning && isLate;
};
