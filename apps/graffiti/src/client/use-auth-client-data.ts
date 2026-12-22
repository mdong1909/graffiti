import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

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

  useLayoutEffect(() => {
    loadRef.current = load;
  });

  const [wasEnabled, setWasEnabled] = useState(enabled);

  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);

    if (enabled) {
      setState((previous) => ({
        ...previous,
        isFetching: true,
      }));
    }
  }

  // Leaves `isFetching` to its caller, which has already set it by the time this runs.
  const runLoad = useCallback(async () => {
    const loadId = ++latestLoadId.current;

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

  const refetch = useCallback(async () => {
    setState((previous) => ({
      ...previous,
      isFetching: true,
    }));

    await runLoad();
  }, [runLoad]);

  useEffect(() => {
    if (enabled) {
      void runLoad();
    }
  }, [enabled, runLoad]);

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
