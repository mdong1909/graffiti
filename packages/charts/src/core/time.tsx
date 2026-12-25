import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactElement, ReactNode } from "react";

import { createChartStore } from "./internal/store.ts";
import type { ChartStore } from "./internal/store.ts";
import { isZoomed } from "./internal/transform.ts";

/** A span of time in milliseconds. */
export interface TimeRange {
  readonly from: number;
  readonly to: number;
}

/** A wall clock (deploys, latency), or time since a start (a trace, a profile, a CI run). */
export type TimeClock = "wall" | "elapsed";

/**
 * The moment under the pointer or keys, or null. It's a store rather than state, so moving the
 * pointer redraws each chart's overlay without rendering any chart again; `useTimeCursor` renders
 * DOM that shows it.
 */
export type TimeCursor = ChartStore<number | null>;

/**
 * What a part of a time chart needs to act on the shared time without following it: the clock,
 * the whole range, the cursor, and the setters. It changes only with the clock or the whole range,
 * so a part that reads it doesn't render again on every zoom step or pointer move.
 */
export interface TimeControls {
  readonly clock: TimeClock;
  readonly full: TimeRange;
  readonly cursor: TimeCursor;
  readonly setView: (view: TimeRange) => void;
  readonly setBrush: (brush: TimeRange | null) => void;
  readonly setSelection: (selection: TimeRange | null) => void;
}

/** The shared time model: one view, one cursor, one brush, and one selection. */
export interface TimeSyncValue extends TimeControls {
  readonly view: TimeRange;
  readonly brush: TimeRange | null;
  readonly selection: TimeRange | null;
}

const TimeSyncContext = createContext<TimeSyncValue | null>(null);
const TimeControlsContext = createContext<TimeControls | null>(null);

/** How far in a time chart zooms: down to this share of its whole range. */
export const MAX_TIME_ZOOM = 2000;

/** Keeps a view inside the whole range, no narrower than `MAX_TIME_ZOOM` allows. */
export function clampTimeView(view: TimeRange, full: TimeRange): TimeRange {
  const fullSpan = full.to - full.from;
  const span = Math.min(fullSpan, Math.max(fullSpan / MAX_TIME_ZOOM, view.to - view.from));
  const from = Math.min(full.to - span, Math.max(full.from, view.from));
  return { from, to: from + span };
}

/**
 * Every time chart inside shares one view (zoom), one cursor (the moment under the pointer or
 * keys), one brush (a drag in progress), and one selection, so hovering one shows the moment in
 * all. A time chart with none around it keeps its own.
 */
export function TimeSync({
  full,
  clock = "wall",
  initialView,
  children,
}: {
  full: TimeRange;
  clock?: TimeClock | undefined;
  initialView?: TimeRange | undefined;
  children: ReactNode;
}): ReactElement {
  const value = useTimeModel(full, clock, initialView);
  const { cursor, setView, setBrush, setSelection } = value;
  const controls = useMemo(
    () => ({ clock: value.clock, full: value.full, cursor, setView, setBrush, setSelection }),
    [value.clock, value.full, cursor, setView, setBrush, setSelection],
  );
  return (
    <TimeControlsContext.Provider value={controls}>
      <TimeSyncContext.Provider value={value}>{children}</TimeSyncContext.Provider>
    </TimeControlsContext.Provider>
  );
}

/** A time model of a chart's own, as `TimeSync` keeps for the charts inside it. */
export function useTimeModel(
  fullGiven: TimeRange,
  clock: TimeClock,
  initialView?: TimeRange,
): TimeSyncValue {
  // A page often writes the range out inline; it changes only with its values, so a new object
  // each render renders nothing inside again.
  const { from: fullFrom, to: fullTo } = fullGiven;
  const full = useMemo(() => ({ from: fullFrom, to: fullTo }), [fullFrom, fullTo]);
  // The whole range, following it as it changes, until it's zoomed; a zoom stays inside it.
  const [zoom, setZoom] = useState<TimeRange | null>(initialView ?? null);
  const view = useMemo(() => (zoom ? clampTimeView(zoom, full) : full), [zoom, full]);
  const [cursor] = useState(() => createChartStore<number | null>(null));
  const [brush, setBrush] = useState<TimeRange | null>(null);
  const [selection, setSelection] = useState<TimeRange | null>(null);
  const setView = useCallback(
    (next: TimeRange) => {
      const clamped = clampTimeView(next, full);
      setZoom(isZoomed([clamped.from, clamped.to], [full.from, full.to]) ? clamped : null);
    },
    [full],
  );
  return useMemo(
    () => ({
      clock,
      full,
      view,
      cursor,
      brush,
      selection,
      setView,
      setBrush,
      setSelection,
    }),
    [clock, full, view, cursor, brush, selection, setView],
  );
}

/** The `TimeSync` around a chart, or null when it stands alone. */
export function useTimeSync(): TimeSyncValue | null {
  return useContext(TimeSyncContext);
}

/**
 * The controls of the `TimeSync` for a part of a primitive that renders only inside its
 * `TimeScope`. It doesn't follow the view; `useScopedTimeView` does, and `useTimeCursor` follows the cursor.
 */
export function useScopedTime(): TimeControls {
  const controls = useContext(TimeControlsContext);
  if (!controls) {
    throw new Error("useScopedTime is used outside a TimeScope.");
  }
  return controls;
}

/**
 * The whole `TimeSync` for a part that draws from the view, the brush, or the selection, inside
 * its `TimeScope`. It renders again whenever any of them changes, but not as the cursor moves: a
 * chart's `overlay` is handed the cursor, a tooltip the point under the pointer, and DOM that shows
 * the moment reads `useTimeCursor`.
 */
export function useScopedTimeView(): TimeSyncValue {
  const sync = useContext(TimeSyncContext);
  if (!sync) {
    throw new Error("useScopedTimeView is used outside a TimeScope.");
  }
  return sync;
}

/** The moment under the pointer in the `TimeSync` around a part, rendering again as it moves. */
export function useTimeCursor(): number | null {
  const controls = useContext(TimeControlsContext);
  return useSyncExternalStore(
    controls?.cursor.subscribe ?? noSubscription,
    controls?.cursor.get ?? noCursor,
    noCursor,
  );
}

const noSubscription = () => () => {};
const noCursor = () => null;
