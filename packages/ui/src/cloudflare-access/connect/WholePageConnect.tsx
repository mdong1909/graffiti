import { createContext, useContext } from "react";
import type { ReactNode } from "react";

const WholePageContext = createContext(false);

/**
 * Wraps what stands in for a whole page, like a FatePage's fallback while its service isn't
 * connected, so a connect panel there says the page needs the service, not parts of it.
 */
export function WholePageConnect({ children }: { children: ReactNode }) {
  return <WholePageContext.Provider value>{children}</WholePageContext.Provider>;
}

/** Whether a connect prompt stands in for the whole page. */
export function useWholePageConnect(): boolean {
  return useContext(WholePageContext);
}
