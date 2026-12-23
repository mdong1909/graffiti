import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

import { SERVICE_IDS } from "../../shared/services/index.generated.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";

/** The services the page's parts say they read, by who said so. */
function createPageServices() {
  const declared = new Map<string, ReadonlyArray<ServiceId>>();
  const hiders = new Set<string>();
  const listeners = new Set<() => void>();
  let snapshot: ReadonlyArray<ServiceId> = [];
  const update = () => {
    snapshot = [...new Set([...declared.values()].flat())];
    for (const listener of listeners) {
      listener();
    }
  };
  return {
    declare: (key: string, services: ReadonlyArray<ServiceId>): (() => void) => {
      declared.set(key, services);
      update();
      return () => {
        declared.delete(key);
        update();
      };
    },
    hideMarks: (key: string): (() => void) => {
      hiders.add(key);
      update();
      return () => {
        hiders.delete(key);
        update();
      };
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): ReadonlyArray<ServiceId> => snapshot,
    getHidden: (): boolean => hiders.size > 0,
  };
}

type PageServicesStore = ReturnType<typeof createPageServices>;

const Context = createContext<PageServicesStore | null>(null);
const NONE: ReadonlyArray<ServiceId> = [];
const subscribeNone = () => () => {};
const getNone = () => NONE;
const getShown = () => false;

/** Holds what the page says it reads, for the header's service marks. In the shell. */
export function PageServicesRoot({ children }: { children: ReactNode }) {
  const [store] = useState(createPageServices);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

/**
 * Says the page reads `services`, beyond its tool's, while this is mounted: a page with no tool,
 * or one whose services depend on what it shows (a wiki page is Confluence or TechDocs).
 */
export function usePageServices(services: ReadonlyArray<ServiceId>): void {
  const store = useContext(Context);
  const key = useId();
  const servicesKey = services.join();
  useLayoutEffect(() => {
    if (!store || !servicesKey) {
      return;
    }
    const wanted = servicesKey.split(",");
    return store.declare(
      key,
      SERVICE_IDS.filter((id) => wanted.includes(id)),
    );
  }, [store, key, servicesKey]);
}

/** Every service the page's parts say they read. */
export function useDeclaredPageServices(): ReadonlyArray<ServiceId> {
  const store = useContext(Context);
  return useSyncExternalStore(
    store?.subscribe ?? subscribeNone,
    store?.getSnapshot ?? getNone,
    getNone,
  );
}

/**
 * Hides the header's service marks while this is mounted, for a page that already lists what's
 * left to connect in its own panel (the homepage's, under its search box).
 */
export function useHidePageServiceMarks(): void {
  const store = useContext(Context);
  const key = useId();
  useLayoutEffect(() => store?.hideMarks(key), [store, key]);
}

/** Whether something on the page hides the header's service marks. */
export function usePageServiceMarksHidden(): boolean {
  const store = useContext(Context);
  return useSyncExternalStore(
    store?.subscribe ?? subscribeNone,
    store?.getHidden ?? getShown,
    getShown,
  );
}
