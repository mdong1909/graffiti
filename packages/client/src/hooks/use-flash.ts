import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A state that turns on for a moment, for a button that says how its action went ("Saved",
 * "Copied") in place of a toast. `flash()` turns it on, and it turns itself off after `duration`.
 */
export const useFlash = (duration = 2000) => {
  const [isOn, setIsOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const flash = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
    }

    setIsOn(true);
    timer.current = setTimeout(() => setIsOn(false), duration);
  }, [duration]);

  return { isOn, flash };
};
