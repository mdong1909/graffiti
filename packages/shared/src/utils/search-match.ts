/** Whether each word typed appears in one of `texts` (an option's label and keywords), ignoring case. */
export const matchesSearch = (query: string, texts: ReadonlyArray<string | null | undefined>) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return true;
  }

  const haystack = texts
    .filter((text): text is string => Boolean(text))
    .join(" ")
    .toLowerCase();

  return words.every((word) => haystack.includes(word));
};

/**
 * The items whose text matches `query`, best first: those containing it, earliest match first, then those
 * holding its letters in order, so an abbreviation such as "setg" still finds "Settings".
 */
export const rankBySearch = <T>(
  items: ReadonlyArray<T>,
  query: string,
  getText: (item: T) => string,
) => {
  const needle = query.trim().toLowerCase();

  if (!needle) {
    return [...items];
  }

  return items
    .flatMap((item, order) => {
      const text = getText(item).toLowerCase();
      const index = text.indexOf(needle);

      if (index !== -1) {
        return [{ item, order, rank: index }];
      }

      return hasLettersInOrder(text, needle)
        ? [{ item, order, rank: Number.MAX_SAFE_INTEGER }]
        : [];
    })
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(({ item }) => item);
};

const hasLettersInOrder = (text: string, needle: string) => {
  let position = 0;

  for (const letter of needle) {
    if (letter === " ") {
      continue;
    }

    position = text.indexOf(letter, position);

    if (position === -1) {
      return false;
    }

    position += 1;
  }

  return true;
};
