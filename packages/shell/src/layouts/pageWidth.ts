/**
 * How wide a page is, by what it holds. `narrow` for what's read down: rows, short sections, text, a form. `wide` for
 * what uses the space: tiles, tables, a map, and a column beside the page's own. There's no third width, so a page says
 * which it is and never sets a size.
 */
export type PageWidth = "narrow" | "wide";

/** The most each takes, in px with its side padding. Only the layouts read it. */
export const PAGE_WIDTH_SIZE = { narrow: 720, wide: 1140 } as const satisfies Record<
  PageWidth,
  number
>;
