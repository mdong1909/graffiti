/**
 * Scrolling the page around a code view. Graffiti's page scrolls in `<main>`, not the window, and
 * lines sit in Pierre's shadow root, so these find the scroller from the view's frame.
 */

import { firstLineSelector } from "@graffiti/shared/markdown/lineSelection.ts";
import type { LineRange } from "@graffiti/shared/markdown/lineSelection.ts";

import { scrollBehavior } from "../theme/reducedMotion.ts";

/** The element that scrolls the page around `frame`. */
function scrollerOf(frame: HTMLElement): HTMLElement {
  let parent = frame.parentElement;
  while (
    parent &&
    !(
      /(auto|scroll)/.test(getComputedStyle(parent).overflowY) &&
      parent.scrollHeight > parent.clientHeight
    )
  ) {
    parent = parent.parentElement;
  }
  return parent ?? document.documentElement;
}

/** How far `element` is below the top of its scroller's visible area. */
function offsetIn(scroller: HTMLElement, element: Element, edge: "top" | "bottom" = "top") {
  const top = scroller === document.documentElement ? 0 : scroller.getBoundingClientRect().top;
  return element.getBoundingClientRect()[edge] - top;
}

/** Scrolls the page so `element`, inside `frame`, sits a third of the way down. */
export function scrollToThird(element: HTMLElement, frame: HTMLElement) {
  const scroller = scrollerOf(frame);
  scroller.scrollTo({
    top: scroller.scrollTop + offsetIn(scroller, element) - scroller.clientHeight / 3,
  });
}

/** Scrolls the page to the top or the bottom of a block, leaving a little room around it. */
export function scrollToEdge(frame: HTMLElement, edge: "top" | "bottom") {
  const scroller = scrollerOf(frame);
  const offset =
    edge === "top"
      ? offsetIn(scroller, frame) - 16
      : offsetIn(scroller, frame, "bottom") - scroller.clientHeight + 16;
  scroller.scrollTo({ top: scroller.scrollTop + offset, behavior: scrollBehavior() });
}

/**
 * Runs `found` with the element of the line `range` starts at, once Pierre has drawn it, trying for
 * about a second.
 */
export function whenLineDrawn(
  frame: HTMLElement,
  range: LineRange,
  found: (element: HTMLElement) => void,
) {
  let tries = 0;
  const look = () => {
    const host = [...frame.querySelectorAll("*")].find((element) => element.shadowRoot);
    const element = host?.shadowRoot?.querySelector<HTMLElement>(firstLineSelector(range));
    if (element) {
      found(element);
    } else if (tries++ < 60) {
      requestAnimationFrame(look);
    }
  };
  look();
}
