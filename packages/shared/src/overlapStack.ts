/** What an `OverlapStack` holds, which sets how far its items overlap. */
export type OverlapStackKind = "people" | "marks" | "flags";

/** The space "+N" may take past an item's own width: "+99" beside the items. */
const MORE_EXTRA = 10;

/**
 * How far each item in a stack covers the next, in pixels. A face loses a quarter. A mark loses
 * only the edge of its tile: with the 2px gap after it, never its glyph. A flag loses an eighth,
 * since it's known by its whole pattern.
 */
export function overlapOf(kind: OverlapStackKind, size: number): number {
  switch (kind) {
    case "people":
      return Math.round(size / 4);
    case "marks":
      return Math.round(size / 5) - 2;
    case "flags":
      return Math.round(size / 8);
  }
}

/** How tall a flag `width` pixels wide is drawn: two thirds, in whole pixels so its edge is sharp. */
export function flagHeight(width: number): number {
  return Math.round((width * 2) / 3);
}

/**
 * How many of `total` items a stack draws before "+N": up to `limit`, or as many as fit a width
 * with room left for "+N". Never one short of all of them, since "+1" takes as much room as the
 * one it stands for. A width of 0 isn't measured yet, so all of them are drawn and clipped.
 */
export function shownInStack(
  total: number,
  limit: number | { width: number; size: number; overlap: number },
): number {
  if (typeof limit === "number") {
    return total <= limit + 1 ? total : limit;
  }
  const { width, size, overlap } = limit;
  const step = size - overlap;
  if (width === 0 || size + (total - 1) * step <= width) {
    return total;
  }
  return Math.max(1, Math.min(total - 2, Math.floor((width - size - MORE_EXTRA) / step)));
}
