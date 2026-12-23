import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

const HighlightContext = createContext<ReadonlyArray<string>>([]);

/**
 * Highlights `query` in every `ResultRow` below it. Each word is matched on its own, since
 * search sources match words anywhere in a row rather than the query as one phrase.
 */
export function SearchHighlight({ query, children }: { query: string; children: ReactNode }) {
  const terms = useMemo(() => query.trim().split(/\s+/).filter(Boolean), [query]);
  return <HighlightContext.Provider value={terms}>{children}</HighlightContext.Provider>;
}

/** The words `SearchHighlight` marks, for text drawn outside a `ResultRow`. */
export function useSearchTerms(): ReadonlyArray<string> {
  return useContext(HighlightContext);
}
