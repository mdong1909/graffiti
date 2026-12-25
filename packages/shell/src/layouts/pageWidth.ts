/**
 * How wide a page is, by what it holds. `narrow` for what's read down: rows, short sections, small
 * groups of people, text, a form. `wide` for what uses the space: charts, big grids, tables with
 * several columns, and a column beside the page's own. There's no third width, so a page says which
 * it is and never sets a size.
 */
export type PageWidth = "narrow" | "wide";

/** The `Container` size of each width, which only the layouts read. */
export const PAGE_WIDTH_SIZE = { narrow: "sm", wide: "lg" } as const satisfies Record<
  PageWidth,
  string
>;
