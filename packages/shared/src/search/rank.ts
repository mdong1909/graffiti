/**
 * Sources rank their own results (people by how close they are in the org, wiki pages by the
 * service's relevance) but say nothing comparable across sources. So results from every
 * source are mixed by how well each title matches the query, and within a tier keep their
 * source's order, taking turns between sources so no one source crowds out the rest.
 */

/** Letters Unicode doesn't write as a plain letter and an accent, as people type them without one. */
const PLAIN_LETTERS: ReadonlyMap<string, string> = new Map([
  ["ø", "o"],
  ["ł", "l"],
  ["đ", "d"],
  ["ı", "i"],
  ["ß", "ss"],
  ["æ", "ae"],
  ["œ", "oe"],
]);

/** `text` in lower case and without accents, so "tomas" and "Tomás" compare as the same. */
export function foldText(text: string): string {
  return text
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[øłđıßæœ]/gu, (letter) => PLAIN_LETTERS.get(letter) ?? letter);
}

/**
 * How well `title` matches `query`, best first: 0 to 6. Whole words beat prefixes of them, and
 * case and accents don't matter (`foldText`).
 */
export function matchTier(title: string, query: string): number {
  const t = foldText(title);
  const q = foldText(query.trim());
  if (!q) {
    return 6;
  }
  if (t === q) {
    return 0;
  }
  if (t.startsWith(q)) {
    // "Chris Chon" before "Christoph" for "chris".
    return /[\p{L}\p{N}]/u.test(t.charAt(q.length)) ? 2 : 1;
  }
  const terms = q.split(/\s+/);
  const words = t.split(/[^\p{L}\p{N}]+/u);
  if (terms.every((term) => words.includes(term))) {
    return 3;
  }
  if (terms.every((term) => words.some((word) => word.startsWith(term)))) {
    return 4;
  }
  if (terms.every((term) => t.includes(term))) {
    return 5;
  }
  // Matched on something other than the title: an email, a description, a page's text.
  return 6;
}

/** Every list's items in one list, best match first; lists come in tie-breaking order. */
export function mixByMatch<T>(
  lists: Array<Array<T>>,
  title: (item: T) => string,
  query: string,
): Array<T> {
  return lists
    .flatMap((items, list) =>
      items.map((item, position) => ({
        item,
        list,
        position,
        tier: matchTier(title(item), query),
      })),
    )
    .sort((a, b) => a.tier - b.tier || a.position - b.position || a.list - b.list)
    .map(({ item }) => item);
}
