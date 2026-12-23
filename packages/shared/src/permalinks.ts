/**
 * The links to things on a page, for the browser and the server alike: an item's id (`comment-42`,
 * `message-7`), the link to it (`/threads/abc#message-7`), and the ids a hash names. Every link to
 * an item on a page is built here (`graffiti/no-hand-built-hash-links`); the page's side, which
 * lights the item a link opens and puts Copy link in its menu, is `@graffiti/ui/permalink`, and the
 * element a hash names is `@graffiti/client/hashElement`.
 */

/**
 * The id an item carries on its page, and the hash that links to it: its kind, then its record's
 * id (`comment-42`, `message-7`, `item-toolu_01`). Never a position in a list.
 */
export function permalinkId(kind: string, id: string): string {
  return `${kind}-${id}`;
}

/**
 * The link to `id`: its hash on the page showing it, or on `page` (`/threads/abc#message-7`) when
 * the item belongs to a page of its own wherever it's shown.
 */
export function permalinkHref(id: string): `#${string}`;
export function permalinkHref<Page extends string>(id: string, page: Page): `${Page}#${string}`;
export function permalinkHref(id: string, page = ""): string {
  return `${page}#${encodeURIComponent(id)}`;
}

/** `href` as an absolute URL, read against `base` (the page's address). */
export function absoluteHref(href: string, base: string): string {
  return new URL(href, base).href;
}

/**
 * The ids a hash may name, the raw fragment first and then decoded, as Void tries them
 * (`#caf%C3%A9` → `caf%C3%A9`, then `café`). None for an empty hash; only the raw one when it
 * doesn't decode or decodes to itself.
 */
export function hashTargetIds(hash: string): Array<string> {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) {
    return [];
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return [raw];
  }
  return decoded === raw || !decoded ? [raw] : [raw, decoded];
}

/** What the hash names, by the first of its ids `lookup` finds; null when it finds none. */
export function findHashTarget<T>(hash: string, lookup: (id: string) => T | null): T | null {
  for (const id of hashTargetIds(hash)) {
    const target = lookup(id);
    if (target) {
      return target;
    }
  }
  return null;
}
