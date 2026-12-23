/**
 * The math a long list is drawn by: where its rows sit, how a scroll box stands for them, and what
 * to draw and hold as they change. The charts' rows use it as well. A page uses `LongList` or
 * `LongGrid` from `@graffiti/ui`, never this.
 */
export { listLayout } from "./layout.ts";
export type { ListGroup, ListLayout, ListRange } from "./layout.ts";
export { rowFinder, rowsStayed } from "./moved.ts";
export type { LongListRows, RowMove, SeenRow } from "./moved.ts";
export { gapSize, listParts } from "./parts.ts";
export type { ListGap, ListPart } from "./parts.ts";
export {
  followsEnd,
  isBarDrag,
  longScroll,
  MAX_SCROLL_HEIGHT,
  scrolledTo,
  scrollToShow,
} from "./scroll.ts";
export type { ScrollPlace } from "./scroll.ts";
export { evenTrack, knownTrack, lastAtOrBefore, MeasuredTrack } from "./track.ts";
