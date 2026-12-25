import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";

import type { ChartInterval } from "../internal/scale.ts";
import type { ChartStore } from "./internal/store.ts";
import { useTimeModel } from "./time.tsx";
import type { TimeSyncValue } from "./time.tsx";

/**
 * What a primitive's own parts read from the `AxisSync` around them: the whole axis, the view, the
 * cursor (the place under the pointer or keys, a store rather than state), and the setter.
 */
export interface AxisSyncControls {
  readonly full: ChartInterval;
  readonly view: ChartInterval;
  readonly cursor: ChartStore<number | null>;
  readonly setView: (view: ChartInterval) => void;
}

// The charts inside share the time model a TimeSync keeps; only what it measures differs.
const AxisSyncContext = createContext<TimeSyncValue | null>(null);

/**
 * Every chart inside whose x axis isn't time shares one view and one cursor along it, as `TimeSync`
 * does for time: the commits under several benchmarks. The view follows `full` until it's zoomed.
 */
export function AxisSync({
  full,
  children,
}: {
  full: ChartInterval;
  children: ReactNode;
}): ReactElement {
  const [from, to] = full;
  const value = useTimeModel(
    useMemo(() => ({ from, to }), [from, to]),
    "elapsed",
  );
  return <AxisSyncContext.Provider value={value}>{children}</AxisSyncContext.Provider>;
}

/** The `AxisSync` around a chart's non-time x axis, as the time model the chart already joins. */
export function useAxisSyncModel(): TimeSyncValue | null {
  return useContext(AxisSyncContext);
}

/** The `AxisSync` around a part, rendering again as the view changes but not as the cursor moves. */
export function useAxisSync(): AxisSyncControls {
  const sync = useContext(AxisSyncContext);
  if (!sync) {
    throw new Error("useAxisSync is used outside an AxisSync.");
  }
  const { full, view, cursor, setView } = sync;
  return useMemo(
    () => ({
      full: [full.from, full.to],
      view: [view.from, view.to],
      cursor,
      setView: (next: ChartInterval) => setView({ from: next[0], to: next[1] }),
    }),
    [full, view, cursor, setView],
  );
}

/** The place under the pointer or keys in the `AxisSync` around a part, rendering again as it moves. */
export function useAxisCursor(): number | null {
  const { cursor } = useAxisSync();
  return useSyncExternalStore(cursor.subscribe, cursor.get, cursor.get);
}
