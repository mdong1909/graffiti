import { hideOthers } from "aria-hidden";
import * as React from "react";

/**
 * While a modal layer is open, hides the rest of the page from assistive tech, as Radix's modals did. Mantine
 * only traps focus, so the button that opened a dialog would otherwise still be found by role behind it.
 * Layers portalled later (a select or menu inside the dialog) are not hidden.
 *
 * Mantine mounts the content a frame after it opens, and a test that looks for the dialog's button in that
 * frame would find the page's one behind the overlay instead. So until the content is there, everything but
 * Mantine's portals (where it is about to appear) is hidden, in the same commit that opens it.
 */
export const useHideOthers = (node: HTMLElement | null, isOpen: boolean) => {
  React.useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }

    const keep = node
      ? [node]
      : Array.from(document.querySelectorAll<HTMLElement>("[data-portal]"));

    if (keep.length === 0) {
      return;
    }

    return hideOthers(keep);
  }, [isOpen, node]);
};
