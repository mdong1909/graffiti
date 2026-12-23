/**
 * What a news item is, for the browser as well as the server: no imports, so pages and panels
 * don't pull a source's parser in. Every source (`feed.server.ts`) turns what it reads into a
 * `NewsItemData`, and fate serves them as `NewsItem` (`fate.server.ts`).
 */

/** Every source News reads, in the order its filter lists them. */
export const NEWS_SOURCES = [
  "hub",
  "wiki",
  "blog",
  "changelog",
  "press",
  "announcement",
  "graffiti",
] as const;

export type NewsSourceId = (typeof NEWS_SOURCES)[number];

export function isNewsSource(value: string): value is NewsSourceId {
  return (NEWS_SOURCES as ReadonlyArray<string>).includes(value);
}

/** Each source's name, as the filter and an item's meta line say it. */
export const NEWS_SOURCE_LABELS: Record<NewsSourceId, string> = {
  hub: "Company Hub",
  wiki: "Wiki blogs",
  blog: "Company blog",
  changelog: "Changelog",
  press: "Press",
  announcement: "Announcements",
  graffiti: "Graffiti",
};

/**
 * Sources whose items are someone else's page: a row opens the outlet in a new tab, and there's
 * no article page in Graffiti.
 */
export const LINK_SOURCES: ReadonlySet<NewsSourceId> = new Set(["press", "announcement"]);

/**
 * Sources whose first tag says where an item was posted: a Hub story's section, a wiki post's
 * space, a changelog entry's product. A blog post's tags are its topics, not a place.
 */
const PLACE_SOURCES: ReadonlySet<NewsSourceId> = new Set(["hub", "wiki", "changelog"]);

/** Where an item was posted within its source, for its byline; null when its source has none. */
export function newsPlace(item: {
  source: NewsSourceId;
  tags: ReadonlyArray<string>;
}): string | null {
  return PLACE_SOURCES.has(item.source) ? (item.tags[0] ?? null) : null;
}

/** Sources read through the viewer's Confluence connection. */
export const CONFLUENCE_SOURCES: ReadonlySet<NewsSourceId> = new Set(["hub", "wiki"]);

export type NewsAuthor = {
  name: string;
  /** Their Graffiti username, when the source names someone Graffiti knows. */
  username: string | null;
};

export type NewsItemData = {
  /** `<source>/<key>`: `blog/<slug>`, `hub/<anchor>`, `wiki/<pageId>`, `press/<id>`. */
  id: string;
  source: NewsSourceId;
  title: string;
  summary: string;
  /** Where it opens: a Graffiti path, or the outlet's URL for press and announcements. */
  href: string;
  /** The original, on its own site. */
  originalUrl: string;
  imageUrl: string | null;
  /** ISO time it was published; null for a Company Hub story that was there before News saw it. */
  publishedAt: string | null;
  authors: Array<NewsAuthor>;
  /** Blog categories, a changelog entry's product, a Hub story's section, a wiki space's name. */
  tags: Array<string>;
  /** Press and announcements: the site it's on ("First Round", "Google Docs"). */
  outlet: string | null;
  /** A wiki post's Confluence space key, so its space (`tags`) links to the space. */
  wikiSpace?: string;
};

/** Where a source stands for the viewer, so a page can say why it has nothing from it. */
export type NewsSourceStatus = {
  source: NewsSourceId;
  /** `off` when an admin turned it off in News (`news.sourcesOff`). */
  status: "ok" | "off" | "not-connected" | "restricted" | "failed";
};

/**
 * How many items one request reads as articles, with their text and more from their source. An
 * article page asks for one; the cap keeps a request naming many ids from fetching a body for
 * each.
 */
export const ARTICLES_PER_REQUEST = 3;

/**
 * Items read by id, the first few marked as articles: only those resolve `body` and `related`.
 * Items reached through a feed are never marked, so a feed asking for `body` gets a preview and
 * fetches nothing.
 */
export function markArticles<T extends object>(
  items: ReadonlyArray<T>,
): Array<T & { article: boolean }> {
  return items.map((item, index) => ({ ...item, article: index < ARTICLES_PER_REQUEST }));
}

/** An item's id from its source and the key that source gives it. */
export function newsItemId(source: NewsSourceId, key: string): string {
  return `${source}/${key}`;
}

/** The source and key of an item's id, or null when it isn't one. */
export function parseNewsItemId(id: string): { source: NewsSourceId; key: string } | null {
  const slash = id.indexOf("/");
  if (slash < 1) {
    return null;
  }
  const source = id.slice(0, slash);
  const key = id.slice(slash + 1);
  if (!isNewsSource(source) || !/^[\w.~-]{1,200}$/.test(key)) {
    return null;
  }
  return { source, key };
}

/** An item's page in Graffiti: `/news/<source>/<key>`. */
export function newsArticlePath(source: NewsSourceId, key: string): string {
  return `/news/${source}/${encodeURIComponent(key)}`;
}

/** The news sources among `values`, once each, in `NEWS_SOURCES`' order; empty means every source. */
export function newsSources(values: ReadonlyArray<string>): Array<NewsSourceId> {
  return NEWS_SOURCES.filter((source) => values.includes(source));
}

/** The sources `?source=` names, comma-separated, dropping anything else; empty for every source. */
export function parseNewsSourceParam(value: string | null | undefined): Array<NewsSourceId> {
  return newsSources((value ?? "").split(",").map((each) => each.trim()));
}

/** The id of a feed record: every source (`news:all`), or the ones picked (`news:hub,blog`). */
export function newsFeedId(sources: ReadonlyArray<NewsSourceId>): string {
  const picked = newsSources(sources);
  return picked.length === 0 ? "news:all" : `news:${picked.join(",")}`;
}

/**
 * The sources a feed record's id names (empty for all of them), or undefined when it isn't one.
 * Only the ids `newsFeedId` writes read back, so each set of sources is one record.
 */
export function parseNewsFeedId(id: string): Array<NewsSourceId> | undefined {
  if (id === "news:all") {
    return [];
  }
  if (!id.startsWith("news:")) {
    return undefined;
  }
  const picked = newsSources(id.slice(5).split(","));
  return picked.length > 0 && newsFeedId(picked) === id ? picked : undefined;
}

/** Every feed record that shows any of `sources`: every source's, and each set holding one. */
export function newsFeedIdsWith(sources: ReadonlyArray<NewsSourceId>): Array<string> {
  const ids = ["news:all"];
  for (let mask = 1; mask < 1 << NEWS_SOURCES.length; mask++) {
    const set = NEWS_SOURCES.filter((_, index) => mask & (1 << index));
    if (set.some((source) => sources.includes(source))) {
      ids.push(newsFeedId(set));
    }
  }
  return ids;
}

/** How many undated items from sources other than the Company Hub a feed keeps. */
export const UNDATED_LENGTH = 10;

/**
 * A feed's items: the newest `length` dated ones, newest first, then the undated ones. Those
 * are mostly the Company Hub's older stories, which a page shows apart from the dated ones
 * rather than losing them under weeks of posts; the Hub's page bounds them, so all are kept.
 * Anything else undated (press coverage added without a date) keeps its source's order, up to
 * `UNDATED_LENGTH`.
 */
export function feedItems(items: ReadonlyArray<NewsItemData>, length: number): Array<NewsItemData> {
  const sorted = sortNewsItems(items);
  const undated = sorted.filter((item) => !item.publishedAt);
  return [
    ...sorted.filter((item) => item.publishedAt).slice(0, length),
    ...undated.filter((item) => item.source === "hub"),
    ...undated.filter((item) => item.source !== "hub").slice(0, UNDATED_LENGTH),
  ];
}

/** When something was published in ms since the epoch, or null when it has no date. */
export function publishedMs(publishedAt: string | null): number | null {
  const at = publishedAt ? Date.parse(publishedAt) : Number.NaN;
  return Number.isNaN(at) ? null : at;
}

/**
 * Items from every source, newest first. Undated items (Company Hub stories from before News)
 * go last, in the order their source gave them.
 */
export function sortNewsItems(items: ReadonlyArray<NewsItemData>): Array<NewsItemData> {
  return items
    .map((item, index) => ({
      item,
      index,
      at: publishedMs(item.publishedAt) ?? -Infinity,
    }))
    .sort((a, b) => (a.at === b.at ? a.index - b.index : b.at - a.at))
    .map(({ item }) => item);
}

/** A slug for a heading or title: lowercase words joined by hyphens. */
export function slugify(text: string): string {
  return (
    text
      .normalize("NFKD")
      .replaceAll(/\p{M}/gu, "")
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, "-")
      .replaceAll(/^-+|-+$/g, "")
      .slice(0, 80) || "item"
  );
}
