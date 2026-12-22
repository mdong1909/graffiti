import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

type Refresh = () => Promise<void>;

const RefreshContext = createContext<Refresh>(async () => {});

/**
 * Lets a dialog refetch the data around it after a mutation, as tRPC's invalidate-everything did, without knowing
 * which requests the page made. Nested providers refetch their own data and every outer provider's.
 */
export const RefreshProvider = <Result,>({
  refresh,
  children,
}: {
  refresh: () => Promise<Result>;
  children: ReactNode;
}) => {
  const outer = useContext(RefreshContext);

  const value = useMemo<Refresh>(
    () => async () => {
      await Promise.all([outer(), refresh()]);
    },
    [outer, refresh],
  );

  return <RefreshContext.Provider value={value}>{children}</RefreshContext.Provider>;
};

/**
 * Refetches the data of every `RefreshProvider` above; does nothing outside one.
 */
export const useRefresh = () => useContext(RefreshContext);
