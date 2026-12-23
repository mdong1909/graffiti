import { createContext, use } from "react";
import type { ReactNode } from "react";

/** `full`: mark, title and qualifier. `compact`: mark and short id, for tight places. */
export type ReferenceLength = "full" | "compact";

const LengthContext = createContext<ReferenceLength>("full");

/**
 * Sets how long the references inside draw. Tight surfaces (hover cards, search rows, the
 * bell, sidebars) wrap their contents in `compact`; documents leave the default, `full`.
 */
export function ReferenceLengthProvider({
  length,
  children,
}: {
  length: ReferenceLength;
  // Optional so `createElement` can pass it as an argument, from files without JSX.
  children?: ReactNode | undefined;
}) {
  return <LengthContext value={length}>{children}</LengthContext>;
}

/** How long references draw here. */
export function useReferenceLength(): ReferenceLength {
  return use(LengthContext);
}
