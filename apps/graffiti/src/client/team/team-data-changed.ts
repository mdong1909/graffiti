import { useEffect } from "react";
import { useRefetch } from "react-fate";

const listeners = new Set<() => Promise<void>>();

/**
 * Tells every mounted team table to refetch after a write changed a team's members or invites. tRPC refetched every
 * query after any mutation; fate refetches only what is asked, and the dialogs that write do not know which pages
 * of which tables are showing. Settles once they all have.
 */
export const notifyTeamDataChanged = async () => {
  await Promise.all([...listeners].map(async (listener) => await listener()));
};

/**
 * Refetches `request` whenever `notifyTeamDataChanged` is called.
 */
export const useRefetchOnTeamDataChange: typeof useRefetch = (request, options) => {
  const refetch = useRefetch(request, options);

  useEffect(() => {
    const listener = async () => {
      await refetch();
    };

    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }, [refetch]);

  return refetch;
};
