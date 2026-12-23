/**
 * Which panes beside a page are open and how big they are, as `PaneSplit` draws them: the open
 * panes in the order they were opened, the column's width in pixels (`null` for the default), and
 * each pane's share of the column's height, in pixels when it was last dragged. The app keeps it
 * (in local storage, say) and reads it back with `readPaneLayout`.
 */
export interface PaneLayout {
  readonly open: ReadonlyArray<string>;
  readonly width: number | null;
  readonly heights: Readonly<Record<string, number>>;
}

export const NO_PANE_LAYOUT: PaneLayout = { open: [], width: null, heights: {} };

/** The narrowest the column, the page beside it, and a pane can be dragged to, in pixels. */
export const MIN_COLUMN = 320;
export const MIN_PAGE = 384;
export const MIN_PANE = 96;

/** A stored layout, or none for anything that isn't one (missing, not JSON, the wrong shape). */
export function readPaneLayout(stored: string | null | undefined): PaneLayout {
  let value: unknown;
  try {
    value = JSON.parse(stored ?? "null");
  } catch {
    return NO_PANE_LAYOUT;
  }
  if (
    typeof value !== "object" ||
    value === null ||
    !("open" in value) ||
    !("width" in value) ||
    !("heights" in value)
  ) {
    return NO_PANE_LAYOUT;
  }
  const { open, width, heights } = value;
  if (!Array.isArray(open) || !open.every((each) => typeof each === "string")) {
    return NO_PANE_LAYOUT;
  }
  if (width !== null && (typeof width !== "number" || !Number.isFinite(width))) {
    return NO_PANE_LAYOUT;
  }
  if (typeof heights !== "object" || heights === null || Array.isArray(heights)) {
    return NO_PANE_LAYOUT;
  }
  const sizes: Array<[string, number]> = [];
  for (const [pane, size] of Object.entries(heights)) {
    if (typeof size !== "number" || !Number.isFinite(size)) {
      return NO_PANE_LAYOUT;
    }
    sizes.push([pane, size]);
  }
  return { open, width, heights: Object.fromEntries(sizes) };
}

/**
 * The panes `PaneSplit` shows at full width, in `panes`' order: the ones the user opened, and those
 * `also` shows though they didn't.
 */
export function shownPanes(
  panes: ReadonlyArray<string>,
  layout: PaneLayout,
  also: ReadonlyArray<string>,
  {
    narrow = false,
  }: {
    /**
     * @deprecated Where it's narrow, `PaneSplit` shows the one pane in front (`paneInFront`)
     * instead. `true` leaves out the panes only `also` shows.
     */
    narrow?: boolean | undefined;
  } = {},
): ReadonlyArray<string> {
  return panes.filter((pane) => layout.open.includes(pane) || (!narrow && also.includes(pane)));
}

/**
 * Where it's narrow (a phone), the pane in front of the page: `front` while it's still one of
 * `panes`, or none for the page. A phone keeps it apart from the layout and never saves it, so the
 * page shows first on every load and a wider screen's layout stays as it was.
 */
export function paneInFront(front: string | null, panes: ReadonlyArray<string>): string | null {
  return front !== null && panes.includes(front) ? front : null;
}

/** The pane in front after a tap on `pane`'s chip: that pane, or the page if it was already in front. */
export function frontAfterTap(front: string | null, pane: string): string | null {
  return front === pane ? null : pane;
}

/** What a `PaneSplit` shows: the layout a wider screen keeps, and a phone's pane in front. */
export interface PaneShowing {
  readonly layout: PaneLayout;
  readonly front: string | null;
}

/**
 * Showing `pane`, as a link someone taps asks. Where it's `narrow` (a phone) it goes in front of
 * the page and the layout stays as it was; at full width it opens in the layout, as `withPane`
 * does, and what's in front on a phone stays.
 */
export function showPane(
  { layout, front }: PaneShowing,
  pane: string,
  { narrow }: { narrow: boolean },
): PaneShowing {
  return narrow ? { layout, front: pane } : { layout: withPane(layout, pane), front };
}

/**
 * The panes `also` shows that the user has put in front since, the same list when nothing
 * changed. One `also` stops showing leaves it, so it gets its dot again if it comes back.
 */
export function viewedAlso(
  viewed: ReadonlyArray<string>,
  also: ReadonlyArray<string>,
  front: string | null,
): ReadonlyArray<string> {
  const next = [
    ...viewed.filter((pane) => also.includes(pane)),
    ...(front !== null && also.includes(front) && !viewed.includes(front) ? [front] : []),
  ];
  return next.length === viewed.length && next.every((pane, index) => pane === viewed[index])
    ? viewed
    : next;
}

/**
 * Whether `pane`'s chip has the "something new" dot on a phone: when the page says so (`dot`), or
 * when `also` shows it by itself and the user hasn't put it in front since, so an automatic open
 * like a browser's new tab isn't silent. Never on the pane in front.
 */
export function chipDot(
  pane: string,
  {
    dot,
    also,
    viewed,
    front,
  }: {
    dot: boolean;
    also: ReadonlyArray<string>;
    viewed: ReadonlyArray<string>;
    front: string | null;
  },
): boolean {
  return pane !== front && (dot || (also.includes(pane) && !viewed.includes(pane)));
}

/**
 * The panes `PaneSplit` draws, in `panes`' order: those shown at full width, and the one in front
 * where it's narrow. CSS picks which of them show at the width the page has.
 */
export function drawnPanes(
  panes: ReadonlyArray<string>,
  layout: PaneLayout,
  also: ReadonlyArray<string>,
  front: string | null,
): ReadonlyArray<string> {
  return panes.filter(
    (pane) => pane === front || layout.open.includes(pane) || also.includes(pane),
  );
}

/** The layout with `pane` open, after the others. */
export function withPane(layout: PaneLayout, pane: string): PaneLayout {
  return layout.open.includes(pane) ? layout : { ...layout, open: [...layout.open, pane] };
}

/** The layout with `pane` closed. */
export function withoutPane(layout: PaneLayout, pane: string): PaneLayout {
  return { ...layout, open: layout.open.filter((each) => each !== pane) };
}

/**
 * The column's width after dragging its edge `moved` pixels (left is negative, and widens it),
 * from `width` when the drag started, leaving the page at least `MIN_PAGE` of `total`.
 */
export function draggedWidth(width: number, moved: number, total: number): number {
  return Math.max(MIN_COLUMN, Math.min(width - moved, total - MIN_PAGE));
}

/**
 * The heights after dragging the line between `above` and `below` `moved` pixels, from
 * `heights` measured when the drag started: the two share what they had, neither going under
 * `MIN_PANE`, and the rest keep theirs.
 */
export function draggedHeights(
  heights: Readonly<Record<string, number>>,
  above: string,
  below: string,
  moved: number,
) {
  const top = heights[above] ?? 0;
  const total = top + (heights[below] ?? 0);
  const next = Math.max(MIN_PANE, Math.min(top + moved, total - MIN_PANE));
  return { ...heights, [above]: next, [below]: total - next };
}

/** A pane's share of the height: what it was dragged to, or else the others' average. */
export function paneShare(layout: PaneLayout, panes: ReadonlyArray<string>, pane: string): number {
  const known = panes.flatMap((each) => layout.heights[each] ?? []);
  const fallback = known.length === 0 ? 1 : known.reduce((sum, each) => sum + each) / known.length;
  return layout.heights[pane] ?? fallback;
}
