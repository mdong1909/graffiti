/**
 * Wiki URLs, shared by the worker and the browser. The Wiki holds two kinds of page, each under
 * `/wiki/` at the path its own service uses, so a link to either becomes a Graffiti one by
 * swapping the origin:
 *
 * - TechDocs: `/wiki/<namespace>/<kind>/<name>/<page>`, like Backstage's `/docs/…`.
 * - Confluence: `/wiki/spaces/<KEY>/pages/<id>/<Title>`, like wiki.example.com's. Confluence's
 *   older `/pages/viewpage.action?pageId=<id>` links have no space, so `/wiki/pages/<id>/` works
 *   too. Either way the page's id in fate is `pages/<id>/`.
 */
import { pageTitle } from "@graffiti/shared/pageTitle.js";
import type { CatalogRef } from "@graffiti/shared/people/backstage.ts";

import { formatDocId, parseDocPath } from "./catalog.ts";
import { ORIGINS } from "./origins.ts";

/** Kept for imports not yet moved to `ORIGINS.confluence`. */
export const CONFLUENCE_ORIGIN = ORIGINS.confluence;

export type WikiPath =
  | { source: "techdocs"; site: CatalogRef; page: string }
  | { source: "confluence"; pageId: string }
  /** A Confluence space, which opens on its home page. */
  | { source: "space"; space: string };

/** Space keys: `RM`, `ENG2`, and personal spaces like `~jdoe`. */
const SPACE_KEY = /^~?[\w.-]+$/;

export function isSpaceKey(key: string): boolean {
  return SPACE_KEY.test(key);
}

/** What follows a space key in a link to the space itself: nothing, or its overview. */
const SPACE_PAGES = new Set(["", "overview"]);

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return "";
  }
}

/** Which page the path after `/wiki/` is; `null` when it isn't one. */
export function parseWikiPath(path: string): WikiPath | null {
  const parts = path.replace(/^\/+/, "").split("/").map(decode);
  if (parts[0] === "pages" && /^\d+$/.test(parts[1] ?? "")) {
    return { source: "confluence", pageId: parts[1] ?? "" };
  }
  if (parts[0] === "spaces" && SPACE_KEY.test(parts[1] ?? "")) {
    if (parts[2] === "pages" && /^\d+$/.test(parts[3] ?? "")) {
      return { source: "confluence", pageId: parts[3] ?? "" };
    }
    // Blog posts: `/spaces/<KEY>/blog/<yyyy>/<mm>/<dd>/<id>/<Title>`.
    if (parts[2] === "blog" && /^\d+$/.test(parts[6] ?? "")) {
      return { source: "confluence", pageId: parts[6] ?? "" };
    }
    return parts.length <= 3 && SPACE_PAGES.has(parts[2] ?? "")
      ? { source: "space", space: parts[1] ?? "" }
      : null;
  }
  const doc = parseDocPath(path);
  return doc ? { source: "techdocs", ...doc } : null;
}

/** A page's id in fate: `pages/<id>/` for Confluence, the path after `/wiki/` for TechDocs. */
export function formatWikiId(path: WikiPath): string {
  switch (path.source) {
    case "techdocs":
      return formatDocId(path);
    case "confluence":
      return `pages/${path.pageId}/`;
    case "space":
      return `spaces/${path.space}/`;
  }
}

/**
 * Whether `id` is a page's id in fate exactly as `formatWikiId` writes it: `pages/<id>/`, or
 * a TechDocs page's path. Spaces aren't pages, and other spellings of a page aren't its id.
 */
export function isWikiPageId(id: string): boolean {
  const page = parseWikiPath(id);
  return page !== null && page.source !== "space" && formatWikiId(page) === id;
}

/** A Confluence page in Graffiti, with its space and title when known, as Confluence links it. */
export function confluenceHref(pageId: string, space?: string, title?: string): string {
  if (!space) {
    return `/wiki/pages/${pageId}/`;
  }
  const slug = title ? encodeURIComponent(title.replaceAll(" ", "+")).replaceAll("%2B", "+") : "";
  return `/wiki/spaces/${encodeURIComponent(space)}/pages/${pageId}/${slug}`;
}

/**
 * A Confluence page on Confluence itself, for "Open in Confluence": by space and title when
 * known, as Confluence links it, and by id otherwise.
 */
export function confluenceUrl(pageId: string, space?: string, title?: string): string {
  if (!space) {
    return `${ORIGINS.confluence}/pages/viewpage.action?pageId=${pageId}`;
  }
  return `${ORIGINS.confluence}${confluenceHref(pageId, space, title).replace(/^\/wiki/, "")}`;
}

/** A Confluence space's home in Graffiti. */
export function confluenceSpaceHref(space: string): string {
  return `/wiki/spaces/${encodeURIComponent(space)}/`;
}

/**
 * Where a page lives outside Graffiti, from its id in fate: Confluence for `pages/<id>/`,
 * Backstage's TechDocs for the rest, whose paths match ours after `/docs/`.
 */
export function wikiSourceUrl(id: string): string {
  const confluencePage = /^pages\/(\d+)\/?$/.exec(id)?.[1];
  if (confluencePage !== undefined) {
    return confluenceUrl(confluencePage);
  }
  return `${ORIGINS.backstage}/docs/${id.replace(/^\/+/, "")}`;
}

/** A wiki page's title as its tab shows it: the page, then its site unless they're the same. */
export function docPageTitle(page: { title: string; siteName: string }): string {
  return pageTitle([page.title, page.title !== page.siteName && page.siteName]);
}
