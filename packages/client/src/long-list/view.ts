import {
  evenTrack,
  knownTrack,
  listLayout,
  MeasuredTrack,
  rowFinder,
  rowsStayed,
} from "@graffiti/shared/long-list/index.ts";
import type {
  ListGroup,
  ListLayout,
  ListRange,
  LongListRows,
  RowMove,
  SeenRow,
} from "@graffiti/shared/long-list/index.ts";

/** What a long list shows, which the page gives it. */
export interface LongListContent<Row> {
  readonly rows: LongListRows<Row>;
  /**
   * A row's own ID, never its place in the list. When it's also the ID of the row's permalink, an
   * address that names a row finds it, drawn or not.
   */
  readonly rowKey: (row: Row) => string;
  /**
   * How tall every row is, when that's known: the list then measures nothing. `undefined` is a
   * row that isn't loaded. Keep a function's identity stable.
   */
  readonly rowHeight?: number | ((row: Row | undefined, index: number) => number) | undefined;
  /** About how tall a row is, for rows that are measured as they're drawn. Its first guess. */
  readonly typicalHeight?: number | undefined;
  readonly groups?: ReadonlyArray<ListGroup> | undefined;
}

/** What a long list draws now, worked out from its content and where it's scrolled to. */
export interface LongListView<Row> {
  readonly content: LongListContent<Row>;
  readonly layout: ListLayout;
  /** The parts of `layout` that are measured as they're drawn. */
  readonly measured: {
    readonly rows: MeasuredTrack | null;
    readonly headings: MeasuredTrack | null;
  };
  readonly range: ListRange;
  /** Rows drawn outside the range, by key: the focused one, the ends of a selection. */
  readonly kept: ReadonlyArray<SeenRow>;
  /** What stayed when the rows last changed, for the list to hold one of them in place. */
  readonly stayed: StayedParts;
}

/** The drawn rows and groups that are still in a list after it changed, in order. */
export interface StayedParts {
  readonly rows: ReadonlyArray<RowMove>;
  readonly groups: ReadonlyArray<RowMove>;
}

const NOTHING: StayedParts = { rows: [], groups: [] };

/** How tall a screen the server draws rows for, since it can't know the reader's. */
const SERVER_SCREEN = 1500;
/** The most rows the server draws, however short they are. */
const SERVER_ROWS = 60;
/** How tall a group's heading counts as until it's drawn. */
const TYPICAL_HEADING = 36;

const NO_GROUPS: ReadonlyArray<ListGroup> = [];

/** The key of the row at `index`, or null for one that isn't loaded. */
export function keyAt<Row>(content: LongListContent<Row>, index: number): string | null {
  const row = content.rows.at(index);
  return index < 0 || row === undefined ? null : content.rowKey(row);
}

/** What a row is known by on the page: its key, or its place while it isn't loaded. */
export function rowId<Row>(content: LongListContent<Row>, index: number): string {
  return keyAt(content, index) ?? `waiting-${index}`;
}

/** What the first render draws, on the server and in the browser alike: a screen from either end. */
export function firstView<Row>(
  content: LongListContent<Row>,
  start: "top" | "end",
): LongListView<Row> {
  const { layout, measured } = layOut(content, null, null);
  const top = start === "top" ? 0 : Math.max(0, layout.total - SERVER_SCREEN);
  const screen = layout.within(top, Math.min(layout.total, top + SERVER_SCREEN));
  const from = start === "end" ? Math.max(screen.from, screen.to - SERVER_ROWS) : screen.from;
  const to = start === "end" ? screen.to : Math.min(screen.to, from + SERVER_ROWS);
  const range = rangeOf(layout, from, to);
  return {
    content,
    layout,
    measured,
    // A closed group has no rows to say it's on the screen, only its heading.
    range: {
      ...range,
      groupFrom: from === screen.from ? screen.groupFrom : range.groupFrom,
      groupTo: to === screen.to ? screen.groupTo : range.groupTo,
    },
    kept: [],
    stayed: NOTHING,
  };
}

/**
 * The view after the page gives the list other rows. This is where it's decided what stayed and
 * what's new, once, for what to draw and for what to hold in place alike.
 *
 * Everything that was drawn stays drawn wherever its row went, even far from the rest, so a row
 * keeps its element, its state and the focus. The list lets go of those it needn't keep right after.
 */
export function changedView<Row>(
  view: LongListView<Row>,
  content: LongListContent<Row>,
): LongListView<Row> {
  const old = view.content;
  const length = content.rows.length;
  const find = rowFinder(content.rows, (index) => keyAt(content, index), old.rows.length);
  const drawn = rowsAround(view, 0);
  const stayed: StayedParts = {
    rows: rowsStayed(rowsAround(view, NEIGHBORS), find),
    groups: groupsStayed(view, content.groups ?? NO_GROUPS),
  };
  // A row that's kept from far above says nothing of how far those around the screen moved.
  const first = stayed.rows.find(({ from }) => from >= view.range.from) ?? stayed.rows[0];
  const shift = first === undefined ? 0 : first.to - first.from;
  const was = view.measured.rows;
  const { layout, measured } = layOut(
    content,
    was === null
      ? null
      : first === undefined && drawn.length > 0
        ? new MeasuredTrack(length, was.average)
        : was.resized(length, shift),
    view.measured.headings,
  );
  const size = Math.max(1, view.range.to - view.range.from);
  const [group] = stayed.groups;
  const start =
    first !== undefined
      ? view.range.from + shift
      : group === undefined
        ? 0
        : layout.firstRow(group.to);
  const from = clamp(start, 0, Math.max(0, length - size));
  const range = withGroups(
    rangeOf(layout, from, Math.min(length, from + size)),
    stayed.groups.map(({ to }) => to),
  );
  return {
    content,
    layout,
    measured,
    range,
    kept: drawn.flatMap((row) => {
      const index = find(row);
      return index < 0 || (index >= range.from && index < range.to)
        ? []
        : [{ index, key: row.key }];
    }),
    stayed,
  };
}

/** How many rows past those drawn show which of them moved, when one did. */
const NEIGHBORS = 3;

/** Every loaded row a view draws, in its range or kept, and `more` past the range, in order. */
function rowsAround<Row>(
  { content, range, kept }: LongListView<Row>,
  more: number,
): ReadonlyArray<SeenRow> {
  const from = Math.max(0, range.from - more);
  const to = Math.min(content.rows.length, range.to + more);
  const drawn = kept.filter(({ index }) => index < from || index >= to);
  for (let index = from; index < to; index += 1) {
    const key = keyAt(content, index);
    if (key !== null) {
      drawn.push({ index, key });
    }
  }
  return drawn.toSorted((a, b) => a.index - b.index);
}

/** Where the groups a view draws went, by their IDs. */
function groupsStayed<Row>(
  { content, range }: LongListView<Row>,
  groups: ReadonlyArray<ListGroup>,
): ReadonlyArray<RowMove> {
  if (range.groupTo === range.groupFrom || groups.length === 0) {
    return [];
  }
  const now = new Map(groups.map((group, index) => [group.id, index]));
  return (content.groups ?? NO_GROUPS)
    .slice(range.groupFrom, range.groupTo)
    .flatMap(({ id }, offset) => {
      const to = now.get(id);
      return to === undefined ? [] : [{ from: range.groupFrom + offset, to }];
    });
}

/** The most headings a change draws to keep those that were drawn. */
const MOST_HEADINGS = 100;

/** `range` with the headings of `groups` drawn as well, so each keeps its element and the focus. */
function withGroups(range: ListRange, groups: ReadonlyArray<number>): ListRange {
  const groupFrom = Math.min(range.groupFrom, ...groups);
  const groupTo = Math.max(range.groupTo, ...groups.map((group) => group + 1));
  return groups.length === 0 || groupTo - groupFrom > MOST_HEADINGS
    ? range
    : { ...range, groupFrom, groupTo };
}

/** The range that draws rows `from` up to `to` and the headings among them. */
function rangeOf(layout: ListLayout, from: number, to: number): ListRange {
  if (layout.headings === null) {
    return { from, to, groupFrom: 0, groupTo: 0 };
  }
  // With every group closed there are no rows, only headings.
  return to <= from
    ? layout.within(0, SERVER_SCREEN)
    : { from, to, groupFrom: layout.groupOf(from), groupTo: layout.groupOf(to - 1) + 1 };
}

/** Lays the content out, carrying over what's been measured. */
function layOut<Row>(
  content: LongListContent<Row>,
  measuredRows: MeasuredTrack | null,
  measuredHeadings: MeasuredTrack | null,
): Pick<LongListView<Row>, "layout" | "measured"> {
  const { rows, rowHeight, typicalHeight, groups = NO_GROUPS } = content;
  const measured =
    rowHeight === undefined
      ? (measuredRows ?? new MeasuredTrack(rows.length, typicalHeight ?? TYPICAL_HEADING))
      : null;
  const headings =
    groups.length === 0
      ? null
      : (measuredHeadings?.resized(groups.length, 0) ??
        new MeasuredTrack(groups.length, TYPICAL_HEADING));
  const track =
    measured ??
    (typeof rowHeight === "number"
      ? evenTrack(rows.length, rowHeight)
      : knownTrack(rows.length, (index) => rowHeight?.(rows.at(index), index) ?? 0));
  return { layout: listLayout(track, groups, headings), measured: { rows: measured, headings } };
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}
