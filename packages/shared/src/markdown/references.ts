/**
 * References: what people type or paste to name something (`~ana`, `RM-12`,
 * `group/project!12`, a link to a ticket), read by one list of kinds the app declares, so its
 * editor, its Markdown linker, and its search accept exactly the same things. And the link
 * rewriter, which maps a link to another service to the app's own page for the same thing.
 * `resolveReferences` puts the two together for search: what a query names, and where it goes.
 *
 * Plain functions only, so the Worker and the browser read the same way.
 */

/** Something a kind read, and where it goes. Kinds extend it with what their app draws. */
export interface Reference {
  /** The kind that read it (`ReferenceKind.name`). */
  kind: string;
  /** What it names, so the same thing read twice counts once: `jira:RM-12`. */
  key: string;
  /** How it reads, as it would be typed: `RM-12`, `~ana`, `group/project!12`. */
  label: string;
  /** What it is: "Jira issue". */
  subtitle: string;
  /** Where it goes: a path in the app, or a link to another service. */
  href: string;
}

/** A link someone typed or pasted, with whether it's to the app itself. */
export interface ReferenceLink {
  url: URL;
  own: boolean;
  /** The path, search, and hash for a link to the app itself; the whole link otherwise. */
  target: string;
}

/** How a kind is typed, as one pattern that reads it whole and in running text alike. */
export interface TypedReference<Read extends Reference> {
  /** The reference itself: a regular expression's source, with named groups, no anchors. */
  pattern: string;
  /** A lookbehind that must hold before it in running text: `(?<![\w./-])`. */
  before?: string;
  /** A lookahead that must hold after it in running text: `(?![\w-])`. */
  after?: string;
  /** False for a form that's too ambiguous to read inside a sentence; it's read only whole. */
  prose?: boolean;
  /** What a match names, from its named groups and its text, or null when it names nothing. */
  read: (groups: Readonly<Record<string, string | undefined>>, text: string) => Read | null;
}

/** One kind of reference: how it's typed, and the links it reads. */
export interface ReferenceKind<Read extends Reference = Reference> {
  name: string;
  typed?: TypedReference<Read>;
  link?: (link: ReferenceLink) => Read | null;
}

/** Type-checks a kind where it's written. */
export function defineReferenceKind<Read extends Reference>(
  kind: ReferenceKind<Read>,
): ReferenceKind<Read> {
  return kind;
}

/** A reference found in running text: where, as written, and what it names. */
export interface ReferenceMatch<Read extends Reference> {
  index: number;
  text: string;
  reference: Read;
}

/** Reads references with one list of kinds (`referenceReader`). */
export interface ReferenceReader<Read extends Reference> {
  /** Every kind's reading of a whole typed reference, in the kinds' order. */
  readTyped: (text: string) => Array<Read>;
  /** The first kind's reading of a link, or null when the text isn't a link a kind reads. */
  readLink: (text: string, origin: string) => Read | null;
  /** Every typed reference in running text, left to right, none overlapping. */
  scan: (text: string) => Array<ReferenceMatch<Read>>;
}

/** `text` as a link, given the app's origin, or null when it isn't an `http` or `https` link. */
export function referenceLink(text: string, origin: string): ReferenceLink | null {
  if (!/^https?:\/\//.test(text) || !URL.canParse(text)) {
    return null;
  }
  const url = new URL(text);
  const own = url.origin === origin;
  return { url, own, target: own ? `${url.pathname}${url.search}${url.hash}` : text };
}

/**
 * A reader for `kinds`. Each kind's typed pattern is compiled once with its lookarounds, so a
 * whole input (`readTyped`) and running text (`scan`) accept exactly the same references. Where
 * two kinds match at the same place in running text, the earlier kind wins.
 */
export function referenceReader<Read extends Reference>(
  kinds: ReadonlyArray<ReferenceKind<Read>>,
): ReferenceReader<Read> {
  const typed = kinds.flatMap(({ typed: form }) => {
    if (!form) {
      return [];
    }
    const source = `${form.before ?? ""}(?:${form.pattern})${form.after ?? ""}`;
    return [{ form, whole: new RegExp(`^${source}$`), anywhere: new RegExp(source, "g") }];
  });
  const prose = typed.filter(({ form }) => form.prose !== false);

  return {
    readTyped: (text) =>
      typed.flatMap(({ form, whole }) => {
        const match = whole.exec(text);
        return (match && form.read(match.groups ?? {}, text)) ?? [];
      }),
    readLink: (text, origin) => {
      const link = referenceLink(text, origin);
      if (!link) {
        return null;
      }
      for (const kind of kinds) {
        const found = kind.link?.(link);
        if (found) {
          return found;
        }
      }
      return null;
    },
    scan: (text) => {
      const matches = prose.flatMap(({ form, anywhere }, order) =>
        [...text.matchAll(anywhere)].map((match) => ({ form, match, order })),
      );
      matches.sort((a, b) => a.match.index - b.match.index || a.order - b.order);
      const found: Array<ReferenceMatch<Read>> = [];
      let end = 0;
      for (const { form, match } of matches) {
        if (match.index < end) {
          continue;
        }
        const reference = form.read(match.groups ?? {}, match[0]);
        if (reference) {
          found.push({ index: match.index, text: match[0], reference });
          end = match.index + match[0].length;
        }
      }
      return found;
    },
  };
}

/** The app's page for a link to another service, and what it is (`localLinkMapper`). */
export interface LocalLinkTarget {
  /** What the page is about: `ticket`, `wiki-page`, `team`. */
  kind: string;
  /** Its id in the app: an issue key, a username, a catalog ref. */
  id: string;
  /** Its path in the app. A target leaves out the link's `#fragment`; the mapper carries it over. */
  href: string;
}

/** The links to one service that map to the app's pages. */
export interface LocalLinkDefinition<Service extends string = string> {
  service: Service;
  /** Every host that serves the service. Only `http` and `https` links to them reach `map`. */
  hosts: Iterable<string>;
  /** The app's page for a link to the service, or null to leave the link as it is. */
  map: (url: URL) => LocalLinkTarget | null;
}

/** A link that maps to one of the app's pages: the page, and the service the link was to. */
export type LocalLink<Service extends string = string> = LocalLinkTarget & { service: Service };

/**
 * The link rewriter: maps a link to the app's page for it with `definitions`, each tried in turn
 * on links to its hosts. The first with a page wins, and the link's `#fragment` is kept. Null
 * for anything else, including links already to the app.
 */
export function localLinkMapper<Service extends string>(
  definitions: ReadonlyArray<LocalLinkDefinition<Service>>,
): (url: string) => LocalLink<Service> | null {
  const byHost = new Map<string, Array<LocalLinkDefinition<Service>>>();
  for (const definition of definitions) {
    for (const host of definition.hosts) {
      byHost.set(host, [...(byHost.get(host) ?? []), definition]);
    }
  }
  return (url) => {
    const parsed = URL.canParse(url) ? new URL(url) : null;
    if (!parsed || !/^https?:$/.test(parsed.protocol)) {
      return null;
    }
    for (const definition of byHost.get(parsed.host) ?? []) {
      const target = definition.map(parsed);
      if (target) {
        return { ...target, href: `${target.href}${parsed.hash}`, service: definition.service };
      }
    }
    return null;
  };
}

/** What a query names, with where it goes in the app (`resolveReferences`). */
export type ResolvedReference<
  Read extends Reference = Reference,
  Service extends string = string,
> = (Read | Reference) & {
  /** True when `href` leaves the app, so it opens in a new tab. */
  external: boolean;
  /** The service a link to it maps from, when the link rewriter knows it. */
  service: Service | null;
};

/** What `resolveReferences` reads with. */
export interface ReferenceResolver<Read extends Reference, Service extends string = string> {
  reader: ReferenceReader<Read>;
  /** The link rewriter (`localLinkMapper`). */
  localLink: (url: string) => LocalLink<Service> | null;
  /** The app's origin, so links to it read as its own pages. */
  origin: string;
  /** The app's name, for a link to one of its pages no kind reads: "Graffiti". */
  appName: string;
  /** A service's name, for a link the rewriter maps but no kind reads: "Backstage". */
  serviceName: (service: Service) => string;
}

/**
 * What a whole query names, each with where it goes in the app: the typed reference every kind
 * reads it as (`~ana`, `RM-12`), or the link it is. A kind's reading comes first; a link no kind
 * reads still resolves when the rewriter maps it (read as the app's page it maps to when a kind
 * reads that, or else labeled with its id), or when it's to one of the app's own pages.
 * Each reference's `href` is the app's page for it whenever the rewriter has one. Empty for
 * anything else, so search can show these above its results and leave other queries alone.
 */
export function resolveReferences<Read extends Reference, Service extends string>(
  query: string,
  { reader, localLink, origin, appName, serviceName }: ReferenceResolver<Read, Service>,
): Array<ResolvedReference<Read, Service>> {
  const text = query.trim();
  const resolve = (reference: Read | Reference): ResolvedReference<Read, Service> => {
    const mapped = localLink(reference.href);
    const href = mapped?.href ?? reference.href;
    return {
      ...reference,
      href,
      external: /^https?:\/\//.test(href) && !href.startsWith(`${origin}/`),
      service: mapped?.service ?? null,
    };
  };
  const link = referenceLink(text, origin);
  if (!link) {
    return reader.readTyped(text).map(resolve);
  }
  const read = reader.readLink(text, origin);
  if (read) {
    return [resolve(read)];
  }
  const mapped = localLink(text);
  if (mapped) {
    // The page it maps to may be one a kind reads (a profile from a directory's link).
    const page = reader.readLink(`${origin}${mapped.href}`, origin);
    if (page) {
      return [{ ...resolve(page), service: mapped.service }];
    }
    return [
      {
        kind: mapped.kind,
        key: `${mapped.kind}:${mapped.id}`,
        label: mapped.id,
        subtitle: serviceName(mapped.service),
        href: mapped.href,
        external: false,
        service: mapped.service,
      },
    ];
  }
  return link.own
    ? [
        {
          kind: "page",
          key: `page:${link.target}`,
          label: link.target,
          subtitle: appName,
          href: link.target,
          external: false,
          service: null,
        },
      ]
    : [];
}
