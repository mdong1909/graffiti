import { useSyncExternalStore } from "react";

/**
 * Phones: 640px wide and below, where an app swaps its sidebar for a tab bar and its menus for
 * sheets. CSS writes the same width out (`@media (max-width: 640px)`); code reads it from here.
 */
export const PHONE_QUERY = "(max-width: 640px)";

function subscribe(onChange: () => void): () => void {
  const phone = window.matchMedia(PHONE_QUERY);
  phone.addEventListener("change", onChange);
  return () => phone.removeEventListener("change", onChange);
}

/**
 * Whether the window is phone-sized, following it as it resizes: null while the server renders
 * and the page hydrates, since only the browser knows. Say what unknown means where it's read:
 * `usePhone() === true` to treat it as wide, `usePhone() ?? true` to wait it out as a phone.
 */
export function usePhone(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => null,
  );
}
