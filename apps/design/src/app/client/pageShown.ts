import { useSyncExternalStore } from "react";

/**
 * Whether the page has been shown to someone. Chrome prerenders a page someone is likely to open
 * (the homepage, as they type its address): the page loads, hydrates and runs its effects
 * before anyone sees it, and may never be shown at all. Anything that counts people seeing a
 * page (a visit, a page view) waits for this, which turns true when the browser shows it
 * (`prerenderingchange`), and is true from the start on a page that wasn't prerendered.
 */

function prerendering(): boolean {
  // `document.prerendering` isn't in TypeScript's DOM types yet.
  return "prerendering" in document && document.prerendering === true;
}

function subscribe(onChange: () => void): () => void {
  document.addEventListener("prerenderingchange", onChange);
  return () => document.removeEventListener("prerenderingchange", onChange);
}

/** False on the server and while the page is prerendered; true once someone sees it. */
export function usePageShown(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !prerendering(),
    () => false,
  );
}

/**
 * When the page was shown, on the clock `performance.now()` and marks use: 0 for a page that
 * wasn't prerendered, otherwise the moment it was (the navigation's `activationStart`).
 */
export function pageShownAt(): number {
  const navigation = performance.getEntriesByType("navigation")[0];
  return navigation &&
    "activationStart" in navigation &&
    typeof navigation.activationStart === "number"
    ? navigation.activationStart
    : 0;
}
