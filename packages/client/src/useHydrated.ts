import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};

/**
 * False while the server renders and the page hydrates, then true. Read what only the browser
 * knows (a cookie, the platform, its clock) behind it, so the first render matches the server's
 * HTML: `useHydrated() ? platformModifier() : "⌘"`. A component mounted after the page has
 * hydrated reads true from its first render, with no second render. Only for values that stay put
 * once read: one that changes while the page is open (a cookie set later) is a store of its own,
 * read with `useSyncExternalStore`, so the React Compiler sees it change.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}
