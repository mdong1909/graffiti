import { SharedContext } from "@void/react";
import { useContext } from "react";
import type { ContextType } from "react";

type SharedValue = NonNullable<ContextType<typeof SharedContext>>;

/**
 * The shared data an app's middleware sets for every page, or null where Void provides none:
 * when it renders `_error` or `_not-found` inside the layout after a page fails. Void's own
 * `useShared()` throws there, so a layout or shell that reads shared data would fail too, and
 * Void would fall back to a bare "Something went wrong" with no detail.
 *
 * `isShared` tells the app's shared data from what Void provides on those pages, usually by a
 * key its middleware always sets.
 */
export function useSharedData<T extends SharedValue>(
  isShared: (value: SharedValue) => value is T,
): T | null {
  const shared = useContext(SharedContext);
  return shared && isShared(shared) ? shared : null;
}
