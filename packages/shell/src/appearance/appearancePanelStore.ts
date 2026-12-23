import { useSyncExternalStore } from "react";

/**
 * Whether the Appearance panel is open: one store for the page, so the account menu, the sidebar's
 * identity menu, and an app's phone menu all open the same panel, which `AppFrame` draws once.
 * Kept outside React's tree, since the menus that open it unmount as it opens.
 */
let open = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  open = next;
  for (const listener of listeners) {
    listener();
  }
}

/** Opens the Appearance panel. */
export function openAppearance() {
  set(true);
}

/** Closes the Appearance panel. */
export function closeAppearance() {
  set(false);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppearanceOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}
