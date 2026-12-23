import { createContext, useContext, useLayoutEffect } from "react";

/** What a row can ask of the long list around it. */
export interface LongListRow {
  /** The row's key. */
  readonly key: string;
  /** Keeps the row drawn after it leaves the screen, until the returned function runs. */
  readonly keep: () => () => void;
  /**
   * Whether the list is done with an ID the address names: it went to that row, or someone has
   * been reading since. Something inside a row that has the ID comes into view only until then.
   */
  readonly isDoneWith: (id: string) => boolean;
}

/** The long list row around, for `useKeepRow`; null outside one. */
export const LongListRowContext = createContext<LongListRow | null>(null);

/**
 * Keeps the long list row around in the page after it scrolls away, while `keep` is true: for a
 * row with something half-written in it, or playing. Outside a long list it does nothing.
 */
export function useKeepRow(keep: boolean): void {
  const row = useContext(LongListRowContext);
  useLayoutEffect(() => (keep && row !== null ? row.keep() : undefined), [keep, row]);
}
