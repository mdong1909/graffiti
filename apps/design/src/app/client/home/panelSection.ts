/**
 * Which homepage panel a `HomeSection` belongs to. The board sets it around each panel, so the
 * panel's heading has one id whether the panel is loading, loaded, or failed, and a link to it
 * (`/#home-new-people`) reaches it in any of them.
 */

import { createContext } from "react";

import type { HomePanelId } from "../../shared/home-layout.ts";

/** The panel being drawn, or `null` outside the board (a demo, a miniature homepage). */
export const HomePanelSection = createContext<HomePanelId | null>(null);

/** A panel's section id, its link's hash: `newPeople` is `home-new-people`. */
export function homePanelSectionId(panel: HomePanelId): string {
  return `home-${panel.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/**
 * The panels the board marks New on this visit, which were added to this person's homepage and
 * haven't been on screen yet; `tip` says why they're there. Each panel's `HomeSection` calls
 * `seen` once it's been on screen for a moment. `null` outside the board.
 */
export const HomeNewPanels = createContext<{
  panels: ReadonlySet<HomePanelId>;
  tip: string;
  seen: (panel: HomePanelId) => void;
} | null>(null);
