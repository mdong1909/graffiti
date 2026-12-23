import { createContext, use } from "react";

/** Set by `OverlapStack` around each item it draws. */
export const InOverlapStackContext = createContext(false);

/**
 * Whether this is drawn in an `OverlapStack`, where who's online isn't shown: a stack says who, and
 * a dot on each face would crowd it. An item with a state of its own to show (a reviewer's
 * approval) keeps its dot.
 */
export function useInOverlapStack(): boolean {
  return use(InOverlapStackContext);
}
