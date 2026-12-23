/**
 * Readable addresses for an app's records: a short ID that finds a record alone, a slug made from
 * its name for the part a person reads, and the rule tying them together, that an address resolves
 * by its short ID even when the slug in front of it has gone stale (`staleAddressRedirect`).
 **/

/**
 * The characters a short ID uses: lowercase letters and digits without the look-alikes `l`, `1`,
 * `o` and `0`. Thirty-two of them, so each random byte picks one without bias.
 **/
export const SHORT_ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** How long a short ID is: 32⁶, about a billion, values. */
export const SHORT_ID_LENGTH = 6;

/**
 * A new random short ID, such as `k7x2qm`. Unique only by chance, so the table that keeps it holds
 * it to a unique index and the insert tries again with a new one when it collides.
 **/
export function newShortId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SHORT_ID_LENGTH));

  return Array.from(bytes, (byte) => SHORT_ID_ALPHABET[byte % SHORT_ID_ALPHABET.length]).join("");
}

const SHORT_ID_SHAPE = new RegExp(`^[${SHORT_ID_ALPHABET}]+$`);

/** Whether `value` has a short ID's shape, so a route can tell one from a slug. */
export function isShortId(value: string): boolean {
  return value.length === SHORT_ID_LENGTH && SHORT_ID_SHAPE.test(value);
}

/** The longest a slug gets, before a clash's suffix. */
const SLUG_LENGTH = 64;

/**
 * `name` as one URL segment: lowercase letters, digits and single dashes, such as `payments-api`
 * for "Payments API". `null` when nothing of it is left, as for a name of punctuation alone.
 **/
export function slugOf(name: string): string | null {
  const slug = name
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .slice(0, SLUG_LENGTH)
    .replaceAll(/^-+|-+$/gu, "");

  return slug === "" ? null : slug;
}

/**
 * The slug for `name` under one owner: its own slug, or the first of `slug-2`, `slug-3` and on that
 * isn't `taken` or `reserved`, the words the owner's address uses for its own pages. `fallback` is
 * the slug for a name with none of its own. Refusing a rename to a taken name is the caller's
 * choice; this always finds one free.
 **/
export function freeSlug(
  name: string,
  {
    taken,
    reserved,
    fallback,
  }: { taken: ReadonlySet<string>; reserved: ReadonlySet<string>; fallback: string },
): string {
  const base = slugOf(name) ?? fallback;
  const free = (slug: string) => !taken.has(slug) && !reserved.has(slug) && !isShortId(slug);

  if (free(base)) {
    return base;
  }
  for (let suffix = 2; ; suffix++) {
    const slug = `${base}-${String(suffix)}`;

    if (free(slug)) {
      return slug;
    }
  }
}

/**
 * Where to send a request for `requested` when the record its short ID found lives at `canonical`
 * now, as after a rename changed a slug in front of the ID: `canonical`, keeping the query, or `null`
 * when the request is already there. Compare paths, not whole URLs.
 **/
export function staleAddressRedirect(requested: URL, canonical: string): string | null {
  return requested.pathname === canonical ? null : `${canonical}${requested.search}`;
}
