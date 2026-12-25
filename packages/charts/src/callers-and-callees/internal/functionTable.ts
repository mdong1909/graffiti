import type { FunctionTotal } from "../../flame-chart/profile.ts";

/** Which column the functions sort by, largest first: own time, or time with what they called. */
export type FunctionSort = "self" | "total";

/** The functions largest first by `sort`, ties by name so the order never jumps. */
export function sortFunctions(
  rows: ReadonlyArray<FunctionTotal>,
  sort: FunctionSort,
): Array<FunctionTotal> {
  return [...rows].sort((a, b) => b[sort] - a[sort] || a.fn.localeCompare(b.fn));
}
