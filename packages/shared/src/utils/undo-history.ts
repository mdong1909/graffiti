import { isDeepEqual } from "remeda";

/** What a value was before each change, and what undoing took back. The nearest to now is last in both. */
export type UndoHistory<T> = {
  past: ReadonlyArray<T>;
  future: ReadonlyArray<T>;
};

export const EMPTY_UNDO_HISTORY: UndoHistory<never> = { past: [], future: [] };

const MAX_UNDO_STEPS = 100;

/** Remembers the value from before a change. What was undone can't be redone after it. */
export const recordChange = <T>({ past }: UndoHistory<T>, previous: T): UndoHistory<T> => ({
  past: [...past, previous].slice(-MAX_UNDO_STEPS),
  future: [],
});

/** The value to go back to, with the history once it has, or null when there is nothing to undo. */
export const undoChange = <T>({ past, future }: UndoHistory<T>, current: T) => {
  const value = past.at(-1);

  if (value === undefined) {
    return null;
  }

  return { value, history: { past: past.slice(0, -1), future: [...future, current] } };
};

/** The value to go forward to, with the history once it has, or null when there is nothing to redo. */
export const redoChange = <T>({ past, future }: UndoHistory<T>, current: T) => {
  const value = future.at(-1);

  if (value === undefined) {
    return null;
  }

  return { value, history: { past: [...past, current], future: future.slice(0, -1) } };
};

/**
 * Rewrites every remembered value, such as to drop what can't come back. A step that would then change
 * nothing is left out, so each undo still does something.
 */
export const rewriteHistory = <T>(
  { past, future }: UndoHistory<T>,
  current: T,
  rewrite: (value: T) => T,
): UndoHistory<T> => ({
  past: dropRepeats(past.map(rewrite), current),
  future: dropRepeats(future.map(rewrite), current),
});

const dropRepeats = <T>(values: ReadonlyArray<T>, current: T) =>
  values.filter((value, index) => !isDeepEqual(value, values[index + 1] ?? current));
