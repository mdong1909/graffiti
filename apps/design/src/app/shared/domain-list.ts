/**
 * A list of outside hosts Graffiti treats one way, such as reading their links as Confluence or
 * loading pictures from them. Each list is written once, in `origins.ts`, and read however a
 * use needs it: as hosts to match a link against, as a check on a URL, or as content policy
 * sources. `/admin` shows every list read-only (`DOMAIN_LISTS`).
 */
export interface DomainList {
  /** What the list is for, as `/admin` shows it. */
  readonly label: string;
  readonly description: string;
  /** Each host, like `wiki.example.com`. */
  readonly hosts: ReadonlySet<string>;
  /** `https://` and each host, as content policy sources. */
  readonly sources: ReadonlyArray<string>;
  /** Whether `url` is an `https:` address on one of the hosts. */
  allows: (url: string | URL) => boolean;
}

/** A list from hosts or origins (`ORIGINS.blog`), each read as its host. */
export function domainList({
  label,
  description,
  entries,
}: {
  label: string;
  description: string;
  entries: Iterable<string>;
}): DomainList {
  const hosts: ReadonlySet<string> = new Set([...entries].map(hostOf));
  return {
    label,
    description,
    hosts,
    sources: [...hosts].map((host) => `https://${host}`),
    allows: (url) => {
      const parsed = typeof url === "string" ? parseUrl(url) : url;
      return parsed?.protocol === "https:" && hosts.has(parsed.host);
    },
  };
}

/** One list holding every host of `lists` and `entries`, so a use that covers several stays in step with each. */
export function joinedDomainList({
  label,
  description,
  lists,
  entries = [],
}: {
  label: string;
  description: string;
  lists: ReadonlyArray<DomainList>;
  entries?: Iterable<string>;
}): DomainList {
  return domainList({
    label,
    description,
    entries: [...lists.flatMap((list) => [...list.hosts]), ...entries],
  });
}

function hostOf(entry: string): string {
  if (!entry.includes("://")) {
    return entry.toLowerCase();
  }
  const url = parseUrl(entry);
  if (!url) {
    throw new Error(`Not an origin: ${entry}`);
  }
  return url.host;
}

function parseUrl(url: string): URL | null {
  return URL.canParse(url) ? new URL(url) : null;
}
