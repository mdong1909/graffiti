import { useCallback, useState } from "react";

/**
 * Runs `action` and reports whether a run is still going, as a tRPC mutation's `isPending` did.
 */
export const usePendingAction = <Args extends Array<unknown>>(
  action: (...args: Args) => Promise<void>,
) => {
  const [isPending, setIsPending] = useState(false);

  const run = useCallback(
    async (...args: Args) => {
      setIsPending(true);

      try {
        await action(...args);
      } finally {
        setIsPending(false);
      }
    },
    [action],
  );

  return [run, isPending] as const;
};
