/**
 * Holding something in place while a page settles, such as the row an address names or where a
 * page was scrolled to when someone left it. Whatever holds it lets go the moment the reader takes
 * over, and after a while anyway: a screen reader can scroll without any of the events that say so.
 */

/** What someone does to move through a page themselves. */
const TAKEOVER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Calls `release` once, when the reader scrolls, clicks, or types, or once `ms` have passed. Leave
 * `ms` out to wait for the reader alone. Returns a stop, after which it's never called.
 */
export function untilReaderMoves(release: () => void, ms?: number): () => void {
  const ended = new AbortController();
  const timer = ms === undefined ? undefined : window.setTimeout(() => finish(), ms);
  const stop = () => {
    ended.abort();
    window.clearTimeout(timer);
  };
  const finish = () => {
    stop();
    release();
  };
  for (const type of TAKEOVER_EVENTS) {
    window.addEventListener(type, finish, { signal: ended.signal, passive: true, capture: true });
  }
  return stop;
}

/** The scroll boxes something is putting back where they were. */
const claims = new WeakMap<Element, number>();

/**
 * Says that whoever calls is putting `scroller` back where someone left it, so nothing else does as
 * well: a long list knows the row, where the page only knows how many pixels down it was. Returns
 * the release.
 */
export function claimScroll(scroller: Element): () => void {
  claims.set(scroller, (claims.get(scroller) ?? 0) + 1);
  let claimed = true;
  return () => {
    if (claimed) {
      claimed = false;
      claims.set(scroller, (claims.get(scroller) ?? 1) - 1);
    }
  };
}

export function isScrollClaimed(scroller: Element): boolean {
  return (claims.get(scroller) ?? 0) > 0;
}
