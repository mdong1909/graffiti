import { useCallback, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

interface ChartStateSlot<T> {
  readonly value: T;
  readonly data: ReadonlyArray<unknown>;
}

function sameData(a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>): boolean {
  return a.length === b.length && a.every((each, at) => Object.is(each, b[at]));
}

/** Whether `initial` is a function that makes the value, as `useState` takes it. */
function isMaker<T>(initial: T | (() => T)): initial is () => T {
  return typeof initial === "function";
}

/** Whether a setter was given a function of the current value rather than a value. */
function isUpdater<T>(action: SetStateAction<T>): action is (previous: T) => T {
  return typeof action === "function";
}

function resolve<T>(initial: T | (() => T)): T {
  return isMaker(initial) ? initial() : initial;
}

/**
 * State a chart keeps about its data, like what's selected, collapsed, hidden, or zoomed into:
 * `useState`, except that it goes back to `initial` when anything in `data` changes (compared as
 * `useMemo` compares its dependencies), so a selection or a collapsed set never outlives the data
 * it was about. Name the data the state is about, not every prop: a trace's spans, not its title.
 *
 * The reset happens during the render that sees the new data, so no frame draws the old state
 * over the new data. The setter is stable, like `useState`'s.
 */
export function useChartState<T>(
  initial: T | (() => T),
  data: ReadonlyArray<unknown>,
): [T, Dispatch<SetStateAction<T>>] {
  const [slot, setSlot] = useState<ChartStateSlot<T>>(() => ({ value: resolve(initial), data }));
  let current = slot;
  if (!sameData(slot.data, data)) {
    current = { value: resolve(initial), data };
    // React's way to adjust state when props change: it renders again before committing.
    setSlot(current);
  }
  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (action) =>
      setSlot((previous) => ({
        data: previous.data,
        value: isUpdater(action) ? action(previous.value) : action,
      })),
    [],
  );
  return [current.value, setValue];
}

/** Nothing, as one value, for a selection that lasts as long as its chart. */
const ANY_DATA: ReadonlyArray<unknown> = [];

/**
 * What a chart has selected, by its mark's id: the page's `selected` when it gives one, else the
 * chart's own, from `initialSelected`. Returned like `useState`'s, with the selected mark again as
 * a third value when the page picked it rather than someone in the chart (else null).
 *
 * It lasts while the data refreshes, so live data never drops a pick; an id the data no longer has
 * selects nothing. Name in `data` what a pick is about when new data makes the id another thing's,
 * like a profile's tracks, whose frames reuse ids.
 */
export function useChartSelection(
  selected: string | null | undefined,
  initialSelected: string | null | undefined,
  data: ReadonlyArray<unknown> = ANY_DATA,
): readonly [
  selected: string | null,
  pick: (id: string | null) => void,
  pickedOutside: string | null,
] {
  const [own, pick] = useChartState<string | null>(initialSelected ?? null, data);
  const current = selected === undefined ? own : selected;
  // A pick in the chart sets its own too, so only the page's differs from it.
  return [current, pick, current === own ? null : current];
}

/**
 * Calls `show` once for each thing picked outside the chart (`useChartSelection`'s third value, or
 * what a linked chart has selected), during the render that sees it, to open the way to it.
 */
export function useOutsidePick(outside: string | null, show: (id: string) => void): void {
  const [seen, setSeen] = useState<string | null>(null);
  if (outside !== seen) {
    setSeen(outside);
    if (outside !== null) {
      show(outside);
    }
  }
}
