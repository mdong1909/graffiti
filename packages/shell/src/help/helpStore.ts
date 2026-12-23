/**
 * Whether the Help panel is open, and at what: one store per app, so `?`, the account menu and
 * `?help=` all open the same panel. Kept outside React and the router, so opening Help never
 * re-runs the page's loader or redraws the page behind it.
 */
import { useSyncExternalStore } from "react";

/** Whether Help is open, at a topic or at its home (`null`). */
export interface HelpPanelState<Topic extends string> {
  open: boolean;
  topic: Topic | null;
}

/** Opens and closes an app's Help panel, from anywhere on the page. */
export interface HelpStore<Topic extends string> {
  /** Opens Help at `topic`, or at its home. */
  openHelp: (topic?: Topic | null) => void;
  closeHelp: () => void;
  /** Opens Help at `topic`, or closes it when it's already open there. */
  toggleHelp: (topic: Topic | null) => void;
  useHelpPanel: () => HelpPanelState<Topic>;
}

/** Makes an app's Help store, once in a module of its own; `HelpPanel` draws what it holds. */
export function createHelpStore<Topic extends string>(): HelpStore<Topic> {
  const closed: HelpPanelState<Topic> = { open: false, topic: null };
  let state = closed;
  const listeners = new Set<() => void>();
  const set = (next: HelpPanelState<Topic>) => {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const openHelp = (topic: Topic | null = null) => set({ open: true, topic });
  const closeHelp = () => set(closed);
  return {
    openHelp,
    closeHelp,
    toggleHelp: (topic) => (state.open && state.topic === topic ? closeHelp() : openHelp(topic)),
    useHelpPanel: () =>
      useSyncExternalStore(
        subscribe,
        () => state,
        () => closed,
      ),
  };
}
