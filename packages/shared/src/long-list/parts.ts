import type { ListLayout, ListRange } from "./layout.ts";

/** Where a gap starts or ends: a row's or a heading's edge, or the list's own. */
type ListEdge =
  | { readonly at: "start" | "end" }
  | { readonly at: "row-start" | "row-end"; readonly row: number }
  | { readonly at: "heading-start" | "heading-end"; readonly group: number };

/** An empty stretch standing for the rows that aren't drawn between two edges. */
export interface ListGap {
  readonly kind: "gap";
  readonly key: string;
  readonly from: ListEdge;
  readonly to: ListEdge;
}

interface ListRowPart {
  readonly kind: "row";
  readonly row: number;
}

interface ListGroupPart {
  readonly kind: "group";
  readonly group: number;
  /** What's under its heading, which is always drawn. */
  readonly parts: ReadonlyArray<ListGap | ListRowPart>;
}

/** What a long list draws, in order, from its first pixel to its last. */
export type ListPart = ListGap | ListRowPart | ListGroupPart;

/**
 * What to draw for the rows and groups in `range`, and for `kept` rows outside it (the one with
 * the focus, the ends of a selection), in document order. Gaps fill in for everything else, so the
 * parts always add up to the whole list. The first and last parts are always gaps, which may be
 * empty, so scrolling never adds or removes them.
 */
export function listParts(
  layout: ListLayout,
  range: ListRange,
  kept: ReadonlyArray<number> = [],
): ReadonlyArray<ListPart> {
  const extra = kept
    .filter((row) => (row < range.from || row >= range.to) && row >= 0 && row < layout.rows.count)
    .toSorted((a, b) => a - b);
  const rows = [
    ...extra.filter((row) => row < range.from),
    ...Array.from({ length: range.to - range.from }, (_, index) => range.from + index),
    ...extra.filter((row) => row >= range.to),
  ];
  const parts: Array<ListPart> = [];
  let edge: ListEdge = { at: "start" };
  const gapTo = (to: ListEdge, key: string): ListGap => ({ kind: "gap", key, from: edge, to });
  if (layout.headings === null) {
    rows.forEach((row, index) => {
      if (index === 0 || rows[index - 1] !== row - 1) {
        parts.push(gapTo({ at: "row-start", row }, index === 0 ? "lead" : `before-${row}`));
      }
      parts.push({ kind: "row", row });
      edge = { at: "row-end", row };
    });
    if (rows.length === 0) {
      parts.push(gapTo({ at: "start" }, "lead"));
    }
    parts.push(gapTo({ at: "end" }, "trail"));
    return parts;
  }
  const groups = new Set(extra.map((row) => layout.groupOf(row)));
  for (let group = range.groupFrom; group < range.groupTo; group += 1) {
    groups.add(group);
  }
  let last = -1;
  for (const group of [...groups].toSorted((a, b) => a - b)) {
    if (last === -1 || group !== last + 1) {
      parts.push(
        gapTo({ at: "heading-start", group }, last === -1 ? "lead" : `before-group-${group}`),
      );
    }
    const inside: Array<ListGap | ListRowPart> = [];
    const first = layout.firstRow(group);
    const end = layout.firstRow(group + 1);
    edge = { at: "heading-end", group };
    let next = first;
    for (const row of rows) {
      if (row < first || row >= end) {
        continue;
      }
      if (row !== next) {
        inside.push(gapTo({ at: "row-start", row }, `before-${row}`));
      }
      inside.push({ kind: "row", row });
      edge = { at: "row-end", row };
      next = row + 1;
    }
    if (next < end) {
      const bottom: ListEdge = { at: "row-end", row: end - 1 };
      inside.push(gapTo(bottom, `after-${group}`));
      edge = bottom;
    }
    parts.push({ kind: "group", group, parts: inside });
    last = group;
  }
  parts.push(gapTo({ at: "end" }, "trail"));
  return parts;
}

/** How tall a gap is, in the list's own pixels. */
export function gapSize(layout: ListLayout, gap: ListGap): number {
  return Math.max(0, edgeAt(layout, gap.to) - edgeAt(layout, gap.from));
}

/** Where an edge is, in pixels from the list's top. */
function edgeAt(layout: ListLayout, edge: ListEdge): number {
  switch (edge.at) {
    case "start":
      return 0;
    case "end":
      return layout.total;
    case "row-start":
      return layout.rowStart(edge.row);
    case "row-end":
      return layout.rowEnd(edge.row);
    case "heading-start":
      return layout.headingStart(edge.group);
    case "heading-end":
      return layout.headingEnd(edge.group);
  }
}
