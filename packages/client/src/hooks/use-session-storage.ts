import { logger } from "@graffiti/shared/utils/logger.ts";
import type { Dispatch, SetStateAction } from "react";
import * as React from "react";

function dispatchStorageEvent(key: string, newValue: string | null) {
  window.dispatchEvent(new StorageEvent("storage", { key, newValue }));
}

const setSessionStorageItem = <T>(key: string, value: T) => {
  const stringifiedValue = JSON.stringify(value);
  window.sessionStorage.setItem(key, stringifiedValue);
  dispatchStorageEvent(key, stringifiedValue);
};

const removeSessionStorageItem = (key: string) => {
  window.sessionStorage.removeItem(key);
  dispatchStorageEvent(key, null);
};

const getSessionStorageItem = (key: string) => {
  return window.sessionStorage.getItem(key);
};

const useSessionStorageSubscribe = (callback: (event: StorageEvent) => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

export function useSessionStorage<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const serializedInitialValue = JSON.stringify(initialValue);

  const getSnapshot = () => getSessionStorageItem(key);
  const getServerSnapshot = () => serializedInitialValue;

  const store = React.useSyncExternalStore(
    useSessionStorageSubscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const setState: Dispatch<SetStateAction<T>> = React.useCallback(
    (v) => {
      try {
        // oxlint-disable-next-line typescript/no-unsafe-assignment -- Only this hook writes the key, always as JSON of T.
        const prevValue: T = store ? JSON.parse(store) : initialValue;
        const nextState = v instanceof Function ? v(prevValue) : v;

        if (nextState === undefined || nextState === null) {
          removeSessionStorageItem(key);
        } else {
          setSessionStorageItem(key, nextState);
        }
      } catch (error) {
        logger.warn(error);
      }
    },
    [key, store, initialValue],
  );

  React.useEffect(() => {
    if (getSessionStorageItem(key) === null && initialValue !== undefined) {
      setSessionStorageItem(key, initialValue);
    }
  }, [key, initialValue]);

  // The stored string is only ever written by this hook from a T.
  // oxlint-disable-next-line typescript/no-unsafe-return
  return [store ? JSON.parse(store) : initialValue, setState];
}
