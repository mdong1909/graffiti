/** A list a page builds from what it knows, with whatever doesn't apply left as nothing. */
export type SparseList<T> = ReadonlyArray<T | null | false | "" | undefined>;

/** What a page did list. */
export function present<T extends object>(list: SparseList<T>): ReadonlyArray<T> {
  return list.filter((item): item is T => Boolean(item));
}
