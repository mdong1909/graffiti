import { createContext, useContext } from "react";

export { useKeepRow } from "@graffiti/client/long-list/keepRow.ts";

/**
 * Where a row is in a list that draws only some of its rows, as the attributes its element
 * carries. A screen reader counts the rows it finds on the page, so without them the 412th of
 * 10,000 would be "row 12 of 40".
 */
export interface RowPlace {
  readonly "aria-posinset"?: number | undefined;
  /** How many rows there are in all; -1 while nobody knows. */
  readonly "aria-setsize"?: number | undefined;
  /** In a grid, which row it is from 1. */
  readonly "aria-rowindex"?: number | undefined;
}

const NO_PLACE: RowPlace = {};

/** Set by `LongList` around each row. */
export const RowPlaceContext = createContext<RowPlace>(NO_PLACE);

/**
 * What a list row's element spreads on itself: its true place inside a `LongList`, and nothing in
 * any other list. `ListRow` does it already, so only a row built from an `<li>` of its own calls it.
 */
export function useRowPlace(): RowPlace {
  return useContext(RowPlaceContext);
}
