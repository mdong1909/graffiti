import {
  DEFAULT_APPEARANCE,
  appearanceHtmlAttrs,
  readAppearance,
} from "@graffiti/shared/theme/appearance.ts";
import type { Appearance, AppearanceChange } from "@graffiti/shared/theme/appearance.ts";
import type { MantineColorSchemeManager } from "@mantine/core";
import { createContext, use, useLayoutEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type { AppearanceChange };

/**
 * Where an app keeps each person's appearance, given to `AppProvider` as `appearance`: the value
 * the server rendered the page with, and how to save a change. The page shows a change before
 * `save` settles, and `value` changing later (another tab's change, through a live update) is
 * shown too.
 */
export type AppearanceStore = {
  value: Appearance;
  save: (next: Appearance) => Promise<void> | void;
};

type AppearanceState = {
  appearance: Appearance;
  update: (change: AppearanceChange) => void;
  reset: () => void;
  /** Whether changes are kept beyond this page: false when the app gave no store. */
  saved: boolean;
};

/** Outside `AppProvider` (a test, an embed): the defaults, which can't be changed. */
const FIXED: AppearanceState = {
  appearance: DEFAULT_APPEARANCE,
  update: () => {},
  reset: () => {},
  saved: false,
};

const AppearanceContext = createContext<AppearanceState>(FIXED);

/**
 * The person's appearance and how to change it: `update({ base: "slate" })`,
 * `update({ code: { size: 14 } })`, `reset()`. In an app that gave `AppProvider` no store, changes
 * last until the page is left (`saved` is false); outside `AppProvider`, it's the defaults.
 */
export function useAppearance(): AppearanceState {
  return use(AppearanceContext);
}

function applyChange(appearance: Appearance, change: AppearanceChange): Appearance {
  return readAppearance({
    ...appearance,
    ...change,
    custom: { ...appearance.custom, ...change.custom },
    code: { ...appearance.code, ...change.code },
    region: { ...appearance.region, ...change.region },
    access: { ...appearance.access, ...change.access },
  });
}

/** Puts the appearance's attributes on `<html>`, where the theme's stylesheets read them. */
function applyToDocument(appearance: Appearance): void {
  for (const [name, value] of Object.entries(appearanceHtmlAttrs(appearance))) {
    document.documentElement.setAttribute(name, value);
  }
}

/** Changes closer together than this are one, like a color being dragged. */
const SETTLE_MS = 400;

/**
 * `save`, called for a change at once, and for a run of them once at the start and once it settles,
 * so dragging a color isn't a write a frame. Each waits for the one before it, or the older could
 * be the one kept.
 */
function savedOnceSettled(save: (next: Appearance) => Promise<void> | void) {
  let saving: Promise<void> | void;
  let settling: ReturnType<typeof setTimeout> | undefined;
  return (next: Appearance) => {
    const send = () => {
      saving = saving ? saving.then(() => save(next)) : save(next);
    };
    const running = settling !== undefined;
    clearTimeout(settling);
    settling = setTimeout(() => {
      settling = undefined;
      if (running) {
        send();
      }
    }, SETTLE_MS);
    if (!running) {
      send();
    }
  };
}

/**
 * The appearance as of the last change, kept outside React's state for handlers to start from,
 * with the changes that save it and Mantine's color scheme manager reading it. Made once per page.
 */
function appearanceRuntime(
  initial: Appearance,
  initialSave: AppearanceStore["save"] | undefined,
  show: (appearance: Appearance) => void,
) {
  let current = initial;
  let save = initialSave;
  let onMode: ((mode: Appearance["mode"]) => void) | null = null;
  const keep = savedOnceSettled((next) => save?.(next));
  const commit = (next: Appearance) => {
    current = next;
    show(next);
    keep(next);
  };
  const update = (change: AppearanceChange) => commit(applyChange(current, change));
  /**
   * Mantine's color scheme kept in the appearance instead of localStorage, so the Theme row and
   * anything else calling `setColorScheme` save to the person's account.
   */
  const colorSchemeManager: MantineColorSchemeManager = {
    get: () => current.mode,
    set: (mode) => {
      if (mode !== current.mode) {
        update({ mode });
      }
    },
    subscribe: (onUpdate) => {
      onMode = onUpdate;
    },
    unsubscribe: () => {
      onMode = null;
    },
    clear: () => update({ mode: DEFAULT_APPEARANCE.mode }),
  };
  return {
    update,
    reset: () => commit(DEFAULT_APPEARANCE),
    colorSchemeManager,
    /** After a render: what it drew, and the store's latest `save`. */
    sync(appearance: Appearance, nextSave: AppearanceStore["save"] | undefined) {
      current = appearance;
      save = nextSave;
    },
    /** Tells Mantine the mode, whether it changed here or came from another tab. */
    showMode(mode: Appearance["mode"]) {
      onMode?.(mode);
    },
  };
}

/**
 * Holds the appearance for `AppProvider` and hands Mantine a color scheme manager reading it, or
 * none without a store, which leaves Mantine's own (localStorage) in place.
 */
export function useAppearanceState(store: AppearanceStore | undefined) {
  const [appearance, setAppearance] = useState(() =>
    readAppearance(store?.value ?? DEFAULT_APPEARANCE),
  );
  // Another tab's change arrives as a new `value`; adopt it while rendering, as React suggests
  // for state that follows a prop, so nothing renders once with the old one.
  const [storeValue, setStoreValue] = useState(store?.value);
  if (store && store.value !== storeValue) {
    setStoreValue(store.value);
    setAppearance(readAppearance(store.value));
  }

  const [runtime] = useState(() => appearanceRuntime(appearance, store?.save, setAppearance));
  useLayoutEffect(() => runtime.sync(appearance, store?.save));

  const saved = store !== undefined;
  const state = useMemo<AppearanceState>(
    () => ({ appearance, update: runtime.update, reset: runtime.reset, saved }),
    [appearance, runtime, saved],
  );
  const colorSchemeManager = saved ? runtime.colorSchemeManager : undefined;

  // DOM changes rather than state, so nothing re-renders; the server drew the first value already.
  useLayoutEffect(() => {
    applyToDocument(appearance);
    runtime.showMode(appearance.mode);
  }, [appearance, runtime]);

  return { state, colorSchemeManager };
}

export function AppearanceContextProvider({
  state,
  children,
}: {
  state: AppearanceState;
  children: ReactNode;
}) {
  return <AppearanceContext value={state}>{children}</AppearanceContext>;
}
