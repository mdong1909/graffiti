import { lastAtOrBefore } from "./track.ts";
import type { Track } from "./track.ts";

/**
 * A run of rows under a heading, which stays on screen while its rows do. The groups come in the
 * order they're shown, and their rows are the list's, in order: a group of 212 rows is followed
 * by the next one's first. A group with 0 rows shows only its heading, as a closed one does.
 */
export interface ListGroup {
  readonly id: string;
  readonly rows: number;
}

/** Where a long list's rows and group headings sit, in pixels from its top. */
export interface ListLayout {
  readonly rows: Track;
  readonly headings: Track | null;
  /** How tall the whole list is, as far as it's been measured. */
  readonly total: number;
  rowStart(row: number): number;
  rowEnd(row: number): number;
  headingStart(group: number): number;
  headingEnd(group: number): number;
  /** The first row of `group`, or the number of rows for one past the last group. */
  firstRow(group: number): number;
  /** The group `row` is in; -1 in a list without groups. */
  groupOf(row: number): number;
  /** The rows and groups that touch the pixels from `top` to `bottom`. */
  within(top: number, bottom: number): ListRange;
}

/** Rows from `from` up to `to`, and the groups they and any headings between them are in. */
export interface ListRange {
  readonly from: number;
  readonly to: number;
  readonly groupFrom: number;
  readonly groupTo: number;
}

/** Lays out rows one after another, under `groups`' headings where there are any. */
export function listLayout(
  rows: Track,
  groups: ReadonlyArray<ListGroup> = [],
  headings: Track | null = null,
): ListLayout {
  if (headings === null || groups.length === 0) {
    return {
      rows,
      headings: null,
      get total() {
        return rows.total;
      },
      rowStart: (row) => rows.start(row),
      rowEnd: (row) => rows.start(row) + rows.size(row),
      headingStart: () => 0,
      headingEnd: () => 0,
      firstRow: (group) => (group > 0 ? rows.count : 0),
      groupOf: () => -1,
      within: (top, bottom) => ({
        from: rows.count === 0 ? 0 : rows.at(top),
        to: rows.count === 0 ? 0 : rows.at(bottom) + 1,
        groupFrom: 0,
        groupTo: 0,
      }),
    };
  }
  const firsts = new Float64Array(groups.length + 1);
  groups.forEach((group, index) => {
    firsts[index + 1] = (firsts[index] ?? 0) + group.rows;
  });
  const firstRow = (group: number) =>
    group >= groups.length ? rows.count : Math.min(rows.count, firsts[group] ?? 0);
  // The last group that starts at or before a row, so a closed group never claims the next one's.
  const groupOf = (row: number) => lastAtOrBefore(groups.length, (group) => firstRow(group), row);
  const headingStart = (group: number) => headings.start(group) + rows.start(firstRow(group));
  const headingEnd = (group: number) => headingStart(group) + headings.size(group);
  const rowStart = (row: number) => headings.start(groupOf(row) + 1) + rows.start(row);
  /** The row at `offset` in `group`: its first when a heading is there, one past its last after it. */
  const rowIn = (group: number, offset: number) => {
    const first = firstRow(group);
    const end = firstRow(group + 1);
    const inRows = offset - headings.start(group + 1);
    return inRows < rows.start(first) || end === first
      ? first
      : inRows >= rows.start(end)
        ? end
        : rows.at(inRows);
  };
  return {
    rows,
    headings,
    get total() {
      return headings.total + rows.total;
    },
    rowStart,
    rowEnd: (row) => rowStart(row) + rows.size(row),
    headingStart,
    headingEnd,
    firstRow,
    groupOf,
    within(top, bottom) {
      const groupFrom = lastAtOrBefore(groups.length, headingStart, top);
      const groupTo = lastAtOrBefore(groups.length, headingStart, bottom);
      const from = rowIn(groupFrom, top);
      const last = rowIn(groupTo, bottom);
      const heading = bottom < headingEnd(groupTo) || firstRow(groupTo + 1) === firstRow(groupTo);
      return {
        from,
        to: Math.max(from, Math.min(firstRow(groupTo + 1), heading ? last : last + 1)),
        groupFrom,
        groupTo: groupTo + 1,
      };
    },
  };
}
