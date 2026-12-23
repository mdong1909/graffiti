/**
 * The tallest a scroll box's content is made. Firefox stops growing an element at 17.9 million
 * pixels, and Safari at 33.5. So does Chrome, but in the screen's own pixels: 11.2 million of the
 * page's where there are three to each, and fewer zoomed in. A list taller than this scrolls
 * through a box of this height.
 */
export const MAX_SCROLL_HEIGHT = 6_000_000;

/** How a scroll box `viewport` pixels tall stands for `total` pixels of rows. */
export interface LongScroll {
  /** The scroll box's content height. */
  readonly height: number;
  /** The pixel of the rows a scroll position stands for once scrolling rests. */
  toRows(scrollTop: number): number;
  /** The scroll position that stands for a pixel of the rows. */
  toScroll(rowsTop: number): number;
}

/**
 * How much of each end of a taller list is one to one, so its first and last rows are as easy to
 * scroll and drag through as a short list's, and rows above the screen always have room there.
 */
const EXACT_ENDS = 1_000_000;

/**
 * The scroll for `total` pixels of rows: one to one up to `MAX_SCROLL_HEIGHT`. Past it, the box's
 * ends stand for the rows' ends one to one, and its middle for the same share of the rest.
 */
export function longScroll(total: number, viewport: number): LongScroll {
  const height = Math.min(total, MAX_SCROLL_HEIGHT);
  if (height === total) {
    return { height, toRows: (scrollTop) => scrollTop, toScroll: (rowsTop) => rowsTop };
  }
  const lastScroll = height - viewport;
  const lastRows = total - viewport;
  const scale = (lastRows - 2 * EXACT_ENDS) / (lastScroll - 2 * EXACT_ENDS);
  return {
    height,
    toRows: (scrollTop) =>
      scrollTop <= EXACT_ENDS
        ? scrollTop
        : scrollTop >= lastScroll - EXACT_ENDS
          ? lastRows - (lastScroll - scrollTop)
          : EXACT_ENDS + (scrollTop - EXACT_ENDS) * scale,
    toScroll: (rowsTop) =>
      rowsTop <= EXACT_ENDS
        ? rowsTop
        : rowsTop >= lastRows - EXACT_ENDS
          ? lastScroll - (lastRows - rowsTop)
          : EXACT_ENDS + (rowsTop - EXACT_ENDS) / scale,
  };
}

/** A scroll box's position, and the pixel of the rows drawn at its top. */
export interface ScrollPlace {
  readonly scrollTop: number;
  readonly rowsTop: number;
}

/** How many screens one scroll event may cross and still be someone reading along. */
const READING_SCREENS = 3;

/** Whether one scroll event moved so far that someone is dragging the bar, not reading. */
export function isBarDrag(moved: number, viewport: number): boolean {
  return Math.abs(moved) > viewport * READING_SCREENS;
}

/**
 * Where the rows are after the box scrolls to `scrollTop`. A wheel, a finger, or a key moves the
 * rows as far as the box, however many rows there are. Dragging the bar jumps many screens at
 * once, and lands on the share of the rows the bar stands for; so do the box's two ends.
 */
export function scrolledTo(
  from: ScrollPlace,
  scrollTop: number,
  scroll: LongScroll,
  viewport: number,
): ScrollPlace {
  const moved = scrollTop - from.scrollTop;
  const atEdge = scrollTop <= 0 || scrollTop >= scroll.height - viewport;
  return {
    scrollTop,
    rowsTop: atEdge || isBarDrag(moved, viewport) ? scroll.toRows(scrollTop) : from.rowsTop + moved,
  };
}

/** How close to the end of its rows a list counts as at it, in pixels. */
const END_PX = 48;

/**
 * Whether a list that follows its end keeps to it, with `left` pixels below the screen after
 * scrolling by `moved`. Coming near the end is enough on the way down. Any step up lets go, so
 * rows that keep arriving never pull someone back who has started to read.
 */
export function followsEnd(left: number, moved: number): boolean {
  return left <= 1 || (left < END_PX && moved > 0);
}

/**
 * The scroll position that brings the pixels from `top` to `bottom` on screen: just far enough, or
 * null when they're already there. Something taller than the screen shows from its top.
 */
export function scrollToShow(
  scrollTop: number,
  viewport: number,
  top: number,
  bottom: number,
): number | null {
  if (top < scrollTop || (bottom > scrollTop + viewport && bottom - top > viewport)) {
    return top === scrollTop ? null : top;
  }
  return bottom > scrollTop + viewport ? bottom - viewport : null;
}
