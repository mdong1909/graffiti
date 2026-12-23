/**
 * Where links go, shared by the worker and the browser. Every link Graffiti renders from text it
 * didn't write (Markdown, converted Confluence pages, TechDocs articles, chat messages) goes
 * through `graffitiHref`, so a link to something Graffiti has a page for opens that page, and
 * `isExternalHref` decides which of the rest open in a new tab. `/redirect?url=` and
 * `cfi graffiti link` map links the same way.
 *
 * A tool whose pages stand for another service's declares which links in a `graffiti-link.ts`
 * beside it (`defineGraffitiLink`, `graffiti-link.ts` in this folder); nothing here changes.
 */
import { graffitiLinkMapper } from "./graffiti-link.ts";
import type { GraffitiLink, GraffitiLinkDefinition } from "./graffiti-link.ts";
import { formatWikiId, parseWikiPath } from "./wiki.ts";

const definitions = import.meta.glob<GraffitiLinkDefinition>(
  ["../tools/*/graffiti-link.ts", "../tools/*/*.graffiti-link.ts"],
  { eager: true, import: "default" },
);

/**
 * The Graffiti page a link to another service stands for, what it is, and the service, or null
 * when Graffiti has no page for it, including links that are already Graffiti's.
 */
export const graffitiLink: (url: string) => GraffitiLink | null = graffitiLinkMapper(
  Object.values(definitions),
);

/** Where a link should go: its Graffiti page when there is one, otherwise the link unchanged. */
export function graffitiHref(url: string): string {
  return graffitiLink(url)?.href ?? url;
}

// Which links open in a new tab, shared with `<Markdown>`.

/** A page in Graffiti's Wiki. */
export type WikiHref = `/wiki/${string}`;

/** Characters a Graffiti wiki href keeps; anything else (a quote) isn't one we'd write. */
const WIKI_HREF = /^\/wiki\/[\w\-.~:/?#[\]@!$&'()*+,;=%]*$/;

/** A link to a page in Graffiti's Wiki, written as Graffiti writes them. */
export function isWikiHref(href: string): href is WikiHref {
  return WIKI_HREF.test(href);
}

/**
 * What a `:wiki` preview needs for a link to a wiki page, from Confluence, Backstage's
 * TechDocs or Graffiti itself: the page's id in fate, its Graffiti href (keeping any `#section`),
 * and what to call it until the page's title loads, which is the title in the link when there
 * is one, otherwise the link as written. `null` for anything else, spaces included.
 */
export function wikiLinkPreview(url: string): { id: string; href: WikiHref; label: string } | null {
  const href = graffitiHref(url);
  if (!isWikiHref(href)) {
    return null;
  }
  const path = href.slice("/wiki/".length).split(/[?#]/)[0] ?? "";
  const page = parseWikiPath(path);
  if (!page || page.source === "space") {
    return null;
  }
  const slug = /^spaces\/[^/]+\/pages\/\d+\/([^/]+)/.exec(path)?.[1];
  let title = "";
  try {
    title = slug ? decodeURIComponent(slug.replaceAll("+", " ")).trim() : "";
  } catch {
    // A slug that isn't valid percent-encoding: fall back to the link.
  }
  return { id: formatWikiId(page), href, label: title || url };
}
