import { isHomePanelId } from "../../shared/home-layout.ts";
import type { HomePanelId } from "../../shared/home-layout.ts";

/**
 * How tall each homepage panel was when this browser last left the homepage, in pixels, with 0 for
 * one that had nothing to show. A panel still loading takes the same room (`HomeBoard.module.css`), so
 * nothing below it moves when it's in, and one that was empty leaves no gap that then closes. It's
 * a cookie so the server's page has it right too.
 */
export type HomePanelHeights = Partial<Record<HomePanelId, number>>;

export const PANEL_HEIGHTS_COOKIE = "graffiti-home-heights";

/** Taller than any panel gets; past it, a cookie someone edited isn't worth believing. */
const TALLEST = 5000;

/** The cookie that keeps `heights` for a year: `you.312_team.280`. */
export function panelHeightsCookie(heights: HomePanelHeights): string {
  const value = Object.entries(heights)
    .map(([id, height]) => `${id}.${height}`)
    .join("_");
  return `${PANEL_HEIGHTS_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
}

/** The heights in a request's cookies, leaving out what isn't a panel's or a height. */
export function panelHeightsIn(cookieHeader: string | null): HomePanelHeights {
  const cookie = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${PANEL_HEIGHTS_COOKIE}=`));
  const heights: HomePanelHeights = {};
  for (const entry of cookie?.slice(PANEL_HEIGHTS_COOKIE.length + 1).split("_") ?? []) {
    const [id = "", height = ""] = entry.split(".");
    if (isHomePanelId(id) && /^\d+$/.test(height) && Number(height) <= TALLEST) {
      heights[id] = Number(height);
    }
  }
  return heights;
}
