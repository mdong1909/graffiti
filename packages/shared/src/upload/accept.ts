/**
 * Whether a file of this type fits a file input's `accept` (`image/png,image/*,.har`), judged
 * from its type alone, as a drag is: a file being dragged has no name yet. An extension can't be
 * judged that way, so an `accept` with one, or a file with no type, is given the benefit of the
 * doubt; the drop's own checks have the last word.
 */
export function acceptsType(accept: string | undefined, type: string): boolean {
  const tokens = (accept ?? "")
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0 || type === "" || tokens.some((token) => token.startsWith("."))) {
    return true;
  }
  const lower = type.toLowerCase();
  return tokens.some((token) =>
    token.endsWith("/*") ? lower.startsWith(token.slice(0, -1)) : token === lower,
  );
}

/**
 * What a drop would do with the files over it, and how many of them it'll take. One file of the wrong
 * type doesn't stop the rest, unless they're taken `together`. A browser that doesn't list the files
 * until they're dropped gets the benefit of the doubt, with a count of 0.
 */
export function judgeDrag(
  accept: string | undefined,
  items: Iterable<{ kind: string; type: string }>,
  { together = false }: { together?: boolean } = {},
): { state: "over" | "refused"; count: number } {
  const files = [...items].filter((item) => item.kind === "file");
  const taken = files.filter((item) => acceptsType(accept, item.type));
  const isTaken = together ? taken.length === files.length : taken.length > 0 || files.length === 0;

  return { state: isTaken ? "over" : "refused", count: taken.length };
}
