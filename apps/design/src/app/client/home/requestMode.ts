import { createContext, useContext } from "react";

import type { HomePanelId } from "../../shared/home-layout.ts";
import type { HomePanelHeights } from "./panelHeights.ts";

/**
 * How the homepage's requests read fate's cache: `cache-first` uses what's there as it is, and
 * `stale-while-revalidate` shows it while fetching the latest behind it.
 */
export type HomeRequestMode = "cache-first" | "stale-while-revalidate";

export const HomeRequestModeContext = createContext<HomeRequestMode>("cache-first");

/** Where the homepage's data comes from as it opens. */
export interface HomeDataSource {
  /** A full page load brought brand-new data in the loader's snapshot. */
  snapshot: boolean;
  /** The panels whose data wasn't in when the page was sent, which load in the browser. */
  late: ReadonlyArray<HomePanelId>;
  /** How tall each panel was last time, for one that's still loading to take the same room. */
  heights: HomePanelHeights;
}

/** The homepage's `HomeDataSource`, for the board to pick each panel's mode. */
export const HomeDataSourceContext = createContext<HomeDataSource>({
  snapshot: true,
  late: [],
  heights: {},
});

/**
 * The mode for the page's own reads. The loader's snapshot is used as it is; otherwise (a client
 * navigation home) fate shows what it has cached, from the shell's warm-up or the last visit, and
 * fetches the latest behind it.
 */
export function pageRequestMode({ snapshot }: Pick<HomeDataSource, "snapshot">): HomeRequestMode {
  return snapshot ? "cache-first" : "stale-while-revalidate";
}

/**
 * Whether the server drew `panel`'s place without its data, which loads in the browser after the
 * page shows.
 */
export function isLatePanel({ late }: Pick<HomeDataSource, "late">, panel: HomePanelId): boolean {
  return late.includes(panel);
}

/** The mode for a homepage panel's own request: a late one isn't in the snapshot. */
export function panelRequestMode(
  source: Pick<HomeDataSource, "snapshot" | "late">,
  panel: HomePanelId,
): HomeRequestMode {
  return isLatePanel(source, panel) ? "stale-while-revalidate" : pageRequestMode(source);
}

/** Options for a homepage request, for `useRequest(request, useHomeRequestOptions())`. */
export function useHomeRequestOptions() {
  return { mode: useContext(HomeRequestModeContext) } satisfies { mode: HomeRequestMode };
}

/**
 * Options for what the server never fetches: a panel's `laterRequest`, and the header's ticker and
 * status pill. No snapshot brings them, so they show what fate has cached and fetch the latest
 * behind it.
 */
export const LATER_REQUEST_OPTIONS = { mode: "stale-while-revalidate" } as const satisfies {
  mode: HomeRequestMode;
};
