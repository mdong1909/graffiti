/**
 * Where a link goes, decided by its href alone, so no caller sets a flag that can disagree with
 * it. A link to another site (an absolute `http(s)` URL) opens in a new tab; a path is the app's
 * own page and opens in place through the router. `AppLink`, `ListRow`, `Tile`,
 * `InlineReference`, and Markdown all follow this.
 */

/** A link to another site, which opens in a new tab: an absolute `http(s)` URL. */
export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/** The attributes a link to another site gets: a new tab, sending no referrer or opener. */
export const EXTERNAL_LINK = { target: "_blank", rel: "noreferrer" } as const;

/**
 * The attributes a link to `href` needs: `EXTERNAL_LINK` for another site, nothing for the app's
 * own pages. Spread it onto any link that isn't an `AppLink`, like Mantine's `Anchor`,
 * `Menu.Item component="a"`, or `Button component="a"`: `<Anchor href={url} {...linkAttributes(url)}>`.
 * Never write `target="_blank"` by hand; a repo check refuses it.
 */
export function linkAttributes(
  href: string | null | undefined,
): typeof EXTERNAL_LINK | Record<string, never> {
  return href && isExternalHref(href) ? EXTERNAL_LINK : {};
}

/**
 * The app's own page a link goes to, for the router to open in place, or null for a link the
 * browser should follow itself: one to another site, an `/api/` file, or anything that isn't a
 * path. The path must resolve to this origin, since browsers read `/\evil.com` and a path with a
 * tab or newline after its first slash as a link to another host.
 */
export function inAppUrl(href: string, origin: string): URL | null {
  if (!href.startsWith("/") || href.startsWith("/api/")) {
    return null;
  }
  const url = new URL(href, origin);
  return url.origin === origin && !url.pathname.startsWith("/api/") ? url : null;
}
