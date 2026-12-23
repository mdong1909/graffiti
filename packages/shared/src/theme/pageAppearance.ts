import type { CloudContext } from "void";

import { DEFAULT_APPEARANCE, appearanceHtmlAttrs } from "./appearance.ts";
import type { Appearance } from "./appearance.ts";

/**
 * Local dev: `?scheme=dark` or `?scheme=light` draws one page load in that mode, for screenshots,
 * and saves nothing: the server draws it on `<html>`, the browser shows it, and neither the account
 * nor localStorage is written. Every session shares the dev user, so a screenshot that saved its
 * mode would change everyone's.
 */
export const SCHEME_PARAM = "scheme";

export type SchemeOverride = "light" | "dark";

/** The mode a page's URL asks to be drawn in, or `null` when it asks for none. */
export function readSchemeOverride(url: URL): SchemeOverride | null {
  const scheme = url.searchParams.get(SCHEME_PARAM);
  return scheme === "light" || scheme === "dark" ? scheme : null;
}

/** What a page load is drawn with, for the app's shared data and `AccountAppProvider`. */
export type PageAppearance = {
  /** The appearance drawn on `<html>`, on full page loads only; `null` leaves the page's own. */
  appearance: Appearance | null;
  /** Local dev: the mode `?scheme=` asked for, which `appearance` already has. */
  schemeOverride: SchemeOverride | null;
};

const NO_PAGE_APPEARANCE: PageAppearance = { appearance: null, schemeOverride: null };

/**
 * Draws the viewer's appearance on a full page load's `<html>` (`headDefaults.htmlAttrs`), so it
 * never flashes in, and returns it for the page's shared data. `load` reads the signed-in viewer's
 * appearance from the account; pass `null` when there's no one to read it for. An unreadable
 * appearance draws the defaults, so the person can pick again. Client navigations draw nothing:
 * the browser keeps what it has. In local dev, `?scheme=` draws its mode over it.
 */
export async function pageAppearance(
  c: CloudContext,
  load: (() => Promise<Appearance>) | null,
): Promise<PageAppearance> {
  if (!c.isPageRequest() || c.isClientNavigation()) {
    return NO_PAGE_APPEARANCE;
  }
  const saved = load ? await load().catch(() => DEFAULT_APPEARANCE) : null;
  const schemeOverride = import.meta.env.DEV ? readSchemeOverride(new URL(c.req.url)) : null;
  const appearance = schemeOverride
    ? { ...(saved ?? DEFAULT_APPEARANCE), mode: schemeOverride }
    : saved;
  if (appearance) {
    const defaults = c.get("headDefaults");
    c.set("headDefaults", {
      ...defaults,
      htmlAttrs: { ...defaults?.htmlAttrs, ...appearanceHtmlAttrs(appearance) },
    });
  }
  return { appearance, schemeOverride };
}
