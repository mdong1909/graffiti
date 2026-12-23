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
