/**
 * Keeps what's slow to make and asked for again and again, as an `Intl` formatter is: `getOrMake(key, make)` calls
 * `make` only for a key it doesn't hold. It holds the last `limit` new keys, because a key can come from a visitor, as
 * a time zone does, and a Worker keeps its memory between requests.
 */
export const keepLatest = <Value extends object>(limit: number) => {
  const kept = new Map<string, Value>();

  return (key: string, make: () => Value) => {
    const found = kept.get(key);

    if (found) {
      return found;
    }

    const made = make();

    if (kept.size >= limit) {
      const [oldest] = kept.keys();

      kept.delete(oldest);
    }

    kept.set(key, made);

    return made;
  };
};
