import { isElement } from "@graffiti/shared/dom.ts";
import type { MouseEvent } from "react";

import { scrollBehavior } from "./reducedMotion.ts";

/** Centers `tab` in its row, where the row scrolls. Only the row moves, never the page. */
function center(row: HTMLElement, tab: Element | null | undefined, behavior: ScrollBehavior) {
  if (tab) {
    const room = row.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    row.scrollBy({ left: box.left + box.width / 2 - (room.left + room.width / 2), behavior });
  }
}

/**
 * What the theme gives every `Tabs.List`, which keeps to one line and scrolls sideways where its
 * tabs don't fit, as on a phone (`theme.css`): it opens on the tab that's active, and one that's
 * clicked comes to the middle, so the next tab along shows.
 */
export const TABS_ROW = {
  ref: (row: HTMLDivElement | null) => {
    if (row) {
      center(row, row.querySelector('[role="tab"][aria-selected="true"]'), "instant");
    }
  },
  onClick: (event: MouseEvent<HTMLDivElement>) => {
    const { target, currentTarget } = event;
    if (isElement(target)) {
      center(currentTarget, target.closest('[role="tab"]'), scrollBehavior());
    }
  },
};
