/** The nearest ancestor of `element` that scrolls, or the document's. */
export function scrollParent(element: HTMLElement): HTMLElement {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll/u.test(getComputedStyle(parent).overflowY)) {
      return parent;
    }
  }
  return document.documentElement;
}

/** The nearest ancestor of `element` with more in it than it shows, or the document's scroller. */
export function overflowingParent(element: HTMLElement): Element {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (
      parent.scrollHeight > parent.clientHeight &&
      /auto|scroll/u.test(getComputedStyle(parent).overflowY)
    ) {
      return parent;
    }
  }
  return document.scrollingElement ?? document.documentElement;
}
