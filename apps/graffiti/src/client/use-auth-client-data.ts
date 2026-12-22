import { useCallback, useEffect, useRef, useState } from "react";

type AuthClientDataState<T> = {
  data: T | undefined;
  isFetching: boolean;
  hasError: boolean;
};

/**
 * Loads something from Better Auth's client (`authClient`) once the component mounts, or once `enabled` turns
 * on, and keeps the last answer on screen while `refetch` loads it again. An answer to an older load is dropped.
 */
export const useAuthClientData = <T>(
  load: () => Promise<T>,
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const [state, setState] = useState<AuthClientDataState<T>>({
    data: undefined,
    isFetching: enabled,
    hasError: false,
  });

  const loadRef = useRef(load);
  const latestLoadId = useRef(0);

  loadRef.current = load;

  const refetch = useCallback(async () => {
    const loadId = ++latestLoadId.current;

    setState((previous) => ({
      ...previous,
      isFetching: true,
    }));

    try {
      const data = await loadRef.current();

      if (loadId === latestLoadId.current) {
        setState({
          data,
          isFetching: false,
          hasError: false,
        });
      }
    } catch {
      if (loadId === latestLoadId.current) {
        setState((previous) => ({
          ...previous,
          isFetching: false,
          hasError: true,
        }));
      }
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      void refetch();
    }
  }, [enabled, refetch]);

  const hasData = state.data !== undefined;

  return {
    data: state.data,
    isLoading: state.isFetching && !hasData,
    isRefetching: state.isFetching && hasData,
    isError: state.hasError,
    isLoadingError: state.hasError && !hasData,
    refetch,
  };
};
