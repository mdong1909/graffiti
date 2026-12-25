/**
 * A value parts of a chart read as it changes without rendering through React: the moment under
 * the pointer, what a linked chart hovers. `set` tells each listener only when the value changes.
 */
export interface ChartStore<T> {
  readonly get: () => T;
  readonly set: (value: T) => void;
  /** Calls `listener` after each change; returns the call that stops it. */
  readonly subscribe: (listener: () => void) => () => void;
}

/** A store holding `initial`, for `useSyncExternalStore` or a canvas that redraws by itself. */
export function createChartStore<T>(initial: T): ChartStore<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (Object.is(next, value)) {
        return;
      }
      value = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
