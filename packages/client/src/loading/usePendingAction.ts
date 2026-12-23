import { useCallback, useEffect, useRef, useState } from "react";

/** How an action ended: a message to show when it didn't work, nothing when it did. */
export type PendingActionOutcome = string | null | undefined | void;

/** What an action shows when it failed and says nothing more specific. */
const DEFAULT_FAILURE = "Something went wrong. Try again.";

/**
 * Runs an action and says what to show for how it ended: the message it returned, or
 * `failure` when it threw, or null when it worked.
 */
export async function settleAction(
  run: () => Promise<PendingActionOutcome>,
  failure: string,
): Promise<string | null> {
  try {
    return (await run()) ?? null;
  } catch {
    return failure;
  }
}

/**
 * For actions that end by leaving the page, like signing in on another site: their button
 * stays busy until the browser goes.
 */
export function untilPageLeaves(): Promise<never> {
  return new Promise(() => {});
}

/**
 * What a call does while another is running:
 *
 * - `ignore`: nothing, so a second click on Save saves once.
 * - `queue`: waits its turn, for writes that must arrive in order (keys typed into a browser).
 * - `overlap`: starts at once, for a toggle whose optimistic change shows with each click.
 */
export type PendingActionRepeat = "ignore" | "queue" | "overlap";

/**
 * A button's action: `run` starts it, `pending` is true until it ends, for the button's
 * `loading`, `running` is what the latest unfinished call was given (which row is being removed),
 * and `error` is what to say if it didn't work. The action resolves to that message, or nothing
 * when it worked; one that throws shows `failure`. A failure stays until the next `run` or
 * `clearError`, and never stops the calls after it. `error` starts as `initialError`, for a
 * failure the page arrived with. `run` stays the same function across renders.
 *
 * A write through fate uses `useFateAction` (`@graffiti/client/fate/useFateAction.ts`), which is this
 * with fate's results read for you.
 */
export function usePendingAction<Args extends ReadonlyArray<unknown>>(
  action: (...args: Args) => Promise<PendingActionOutcome>,
  {
    failure = DEFAULT_FAILURE,
    initialError = null,
    repeat = "ignore",
  }: {
    failure?: string | undefined;
    initialError?: string | null | undefined;
    repeat?: PendingActionRepeat | undefined;
  } = {},
) {
  const [calls, setCalls] = useState<ReadonlyArray<Args>>([]);
  const [error, setError] = useState<string | null>(initialError);
  const unfinished = useRef(0);
  const last = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  }, [action]);
  const run = useCallback(
    (...args: Args) => {
      if (repeat === "ignore" && unfinished.current > 0) {
        return;
      }
      const start = async () => {
        const message = await settleAction(() => latest.current(...args), failure);
        unfinished.current -= 1;
        setCalls((current) => current.filter((call) => call !== args));
        if (message !== null) {
          setError(message);
        }
      };
      const waits = repeat === "queue" && unfinished.current > 0;
      unfinished.current += 1;
      setCalls((current) => [...current, args]);
      setError(null);
      last.current = waits ? last.current.then(start) : start();
    },
    [failure, repeat],
  );
  const clearError = useCallback(() => setError(null), []);
  return { run, pending: calls.length > 0, running: calls.at(-1) ?? null, error, clearError };
}
