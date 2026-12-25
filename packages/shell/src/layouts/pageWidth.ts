/**
 * The most a page's column takes, in px with its side padding, by what the page holds. A page picks a layout and
 * never sets a width of its own; on a narrower window every one of them fills it.
 */
export const PAGE_MAX_WIDTH = {
  /** What's read down: rows, short sections, a form. `ToolHomePage` and `DetailPage`, unless they say otherwise. */
  narrow: 720,
  /** A long article with a list of its headings: `DetailPage` with `width="reading"`. */
  reading: 1056,
  /** Settings beside the list of their sections: `SettingsFrame`. */
  settings: 1080,
  /** What uses the space: big grids, tables, and a side column (`EntityPage`). */
  wide: 1140,
} as const;
