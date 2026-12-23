/**
 * A mark's id from its parts, like a cell's row and column, or a group's id and an outlier's
 * index. Parts are written as a JSON array, so no two lists of parts make the same id whatever
 * they hold: a row named `a@b` in column `c` never meets row `a` in column `b@c`, and a part may
 * contain any character. Read it back with `markIdParts`.
 */
export function markId(...parts: ReadonlyArray<string | number>): string {
  return JSON.stringify(parts);
}

/** The parts `markId` made an id from, or none when it didn't make it. */
export function markIdParts(id: string): ReadonlyArray<string | number> {
  try {
    const parts: unknown = JSON.parse(id);
    return Array.isArray(parts) &&
      parts.every((part) => typeof part === "string" || typeof part === "number")
      ? parts
      : [];
  } catch {
    return [];
  }
}
