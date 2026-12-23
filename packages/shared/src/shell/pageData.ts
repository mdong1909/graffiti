import type { AdminBanner } from "../admin/banner/banner.ts";
import type { Appearance } from "../theme/appearance.ts";
import type { SchemeOverride } from "../theme/pageAppearance.ts";
import type { ServerClock } from "../time/time.ts";

/*
 * The shell's page data, as the server fills it (`shellShared` in `./shared.ts`) and the shell
 * reads it. Types only, so the browser's side reads them without the server's code.
 */

/** The page data every app's shell reads, which `shellShared` fills from the request. */
export type ShellShared = {
  /** Where fate's requests go during server rendering, which has no `window`. */
  origin: string;
  /** Whether the sidebar is expanded, so the server draws it as the browser will. */
  sidebarExpanded: boolean;
  /**
   * The viewer's time zone, from the cookie `TimeProvider` saves, and when the server rendered the
   * page, so times render in the HTML and hydrate unchanged.
   */
  clock: ServerClock;
  renderedAt: number;
  /**
   * The site banner (`site.banner`) on a signed-in page, and the one this browser dismissed last,
   * so the server leaves a dismissed banner out of the page. `AppFrame` draws it.
   */
  banner: { value: AdminBanner | null; dismissed: string | null };
  /**
   * The signed-in viewer's appearance, on full page loads only (`pageAppearance`), and in local
   * dev the mode `?scheme=` asked for. `ShellProviders` keeps it from there.
   */
  appearance: Appearance | null;
  schemeOverride: SchemeOverride | null;
};

/** What `shellShared` reads that only the app knows. */
export interface ShellSharedSources {
  /** The signed-in viewer's appearance (`@graffiti/server/preferences`), or `null` for none to read. */
  appearance: (() => Promise<Appearance>) | null;
  /**
   * The app's settings (`createSettings`), which the site banner is read from, or `null` for a
   * viewer who isn't signed in. A banner that fails to read is left out.
   */
  settings: SiteBannerSource | null;
  /** Whether the sidebar starts expanded, before the viewer expands or collapses it. */
  sidebarExpandedByDefault: boolean;
}

/** What `shellShared` reads of the app's settings: the site banner `defineSettings` adds. */
export interface SiteBannerSource {
  value: (key: "site.banner") => Promise<AdminBanner | null>;
}
