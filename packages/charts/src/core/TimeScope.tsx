import type { ReactElement, ReactNode } from "react";

import { useSameScale } from "./sameScale.tsx";
import { TimeSync, useTimeSync } from "./time.tsx";
import type { TimeClock, TimeRange } from "./time.tsx";

/**
 * Uses the `TimeSync` around it, or gives what it wraps one of its own over `full`, so a primitive
 * with a time axis works alone and joins a shared axis when placed in one.
 */
export function TimeScope({
  full,
  clock,
  children,
}: {
  full: TimeRange;
  clock?: TimeClock | undefined;
  children: ReactNode;
}): ReactElement {
  const shared = useTimeSync();
  // Time since a start compares between charts on one scale; a time of day doesn't.
  const [from, to] = useSameScale(!shared && clock === "elapsed" ? "x" : null, [
    full.from,
    full.to,
  ]);
  return shared ? (
    <>{children}</>
  ) : (
    <TimeSync full={{ from, to }} clock={clock}>
      {children}
    </TimeSync>
  );
}
