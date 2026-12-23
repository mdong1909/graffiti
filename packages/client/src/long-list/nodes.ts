// Fragment refs are in React 19.3, and still under `canary` in its types.
/// <reference types="react/canary" />
/// <reference types="react-dom/canary" />

import { isElement } from "@graffiti/shared/dom.ts";
import { gapSize, longScroll } from "@graffiti/shared/long-list/index.ts";
import type { ListGap, ListPart } from "@graffiti/shared/long-list/index.ts";
import type { FragmentInstance } from "react";

import { keyAt, rowId } from "./view.ts";
import type { LongListView } from "./view.ts";

declare module "react" {
  // In React 19.3, and missing from its types.
  interface FragmentInstance {
    compareDocumentPosition(node: Node): number;
  }
}

/** A drawn row or heading as it last sat on screen, in pixels from the top of the scroller. */
export interface DrawnBox {
  readonly row: number | null;
  readonly group: number | null;
  /** A loaded row's key; null for a heading, or a row that isn't loaded. */
  readonly key: string | null;
  readonly top: number;
  readonly bottom: number;
  /** From its top to the next thing's, so the space between rows can be CSS's. */
  readonly size: number;
}

/** What sizing the gaps did. */
interface SizedGaps {
  /** The slack they took. */
  readonly taken: number;
  /** Whether any changed size. */
  readonly resized: boolean;
}

/**
 * A long list's elements on the page: it reads where they are and sizes the gaps between them.
 * Rows are held by fragment refs, so a row can draw any element, or its placeholder while it
 * waits, and has nothing to pass on for the list to measure it.
 */
export class LongListNodes {
  container: HTMLElement | null = null;
  readonly #rows = new Map<string, FragmentInstance>();
  readonly #groups = new Map<number, HTMLElement>();
  readonly #gaps = new Map<string, HTMLElement>();
  readonly #refs = new Map<string, (node: FragmentInstance | null) => void>();
  #resized: ResizeObserver | null = null;
  readonly #unwatched = new Set<string>();

  /** Reports every drawn row that changes size to `resized`, until it's given null. */
  observe(resized: ResizeObserver | null): void {
    this.#resized = resized;
    if (resized !== null) {
      for (const id of this.#rows.keys()) {
        this.#watch(id);
      }
    }
  }

  /**
   * Watches a row from the next frame. The list may draw it while it's hearing of other rows'
   * sizes, and a browser reports an error when one that's new then has to wait its turn.
   */
  #watch(id: string): void {
    if (this.#unwatched.size === 0) {
      requestAnimationFrame(() => {
        for (const each of this.#unwatched) {
          const row = this.#rows.get(each);
          if (row !== undefined && this.#resized !== null) {
            row.observeUsing(this.#resized);
          }
        }
        this.#unwatched.clear();
      });
    }
    this.#unwatched.add(id);
  }

  readonly containerRef = (element: HTMLElement | null): void => {
    this.container = element;
  };

  gap(key: string, element: HTMLElement | null): void {
    setOrDelete(this.#gaps, key, element);
  }

  /** A group's whole element: its heading and its rows. */
  group(index: number, element: HTMLElement | null): void {
    setOrDelete(this.#groups, index, element);
  }

  /** How far below the top of the screen a group's heading sticks: under a grid's own headings. */
  headingStop(index: number | null): number {
    const heading = index === null ? null : this.#groups.get(index)?.firstElementChild;
    const top = heading ? Number.parseFloat(getComputedStyle(heading).top) : 0;
    return Number.isNaN(top) ? 0 : top;
  }

  /** The ref for a row, by `rowId`: the same function each time. */
  rowRef(id: string): (node: FragmentInstance | null) => void {
    const known = this.#refs.get(id);
    if (known !== undefined) {
      return known;
    }
    const ref = (node: FragmentInstance | null) => {
      setOrDelete(this.#rows, id, node);
      if (node === null) {
        this.#refs.delete(id);
      } else if (this.#resized !== null) {
        this.#watch(id);
      }
    };
    this.#refs.set(id, ref);
    return ref;
  }

  /** Whether a row is on the page. */
  has(id: string): boolean {
    return this.#rows.has(id);
  }

  /** Moves the focus into a row, to its first control. Says whether the row is drawn. */
  focus(id: string): boolean {
    const row = this.#rows.get(id);
    row?.focus({ preventScroll: true });
    return row !== undefined;
  }

  /** Whether `node` is inside a row. */
  isInRow(node: Node, id: string): boolean {
    const row = this.#rows.get(id);
    return (
      row !== undefined &&
      (row.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_CONTAINED_BY) !== 0
    );
  }

  /** The row's own element around `node`. */
  rowElement(node: Node, id: string): Element | null {
    let element = isElement(node) ? node : node.parentElement;
    while (element?.parentElement && this.isInRow(element.parentElement, id)) {
      element = element.parentElement;
    }
    return element;
  }

  /** Where the list's first pixel is in the window. */
  top<Row>(view: LongListView<Row>, parts: ReadonlyArray<ListPart>): number {
    const lead = this.#gaps.get("lead");
    if (lead !== undefined && isShown(lead)) {
      return lead.getBoundingClientRect().top;
    }
    for (const part of parts) {
      const rects =
        part.kind === "row"
          ? this.#rowRects(view, part.row)
          : part.kind === "group"
            ? Array.from(this.#groups.get(part.group)?.getClientRects() ?? [])
            : [];
      if (rects.length > 0) {
        return Math.min(...rects.map((rect) => rect.top));
      }
    }
    return this.container?.getBoundingClientRect().top ?? 0;
  }

  /** How far the first row starts below the list's own edge: a card's border and padding. */
  padding<Row>(view: LongListView<Row>, parts: ReadonlyArray<ListPart>): number {
    return this.top(view, parts) - (this.container?.getBoundingClientRect().top ?? 0);
  }

  #rowRects<Row>(view: LongListView<Row>, row: number): ReadonlyArray<DOMRect> {
    return this.#rows.get(rowId(view.content, row))?.getClientRects() ?? [];
  }

  /** Where everything drawn is, from `screenTop` down. */
  read<Row>(
    view: LongListView<Row>,
    parts: ReadonlyArray<ListPart>,
    screenTop: number,
  ): ReadonlyArray<DrawnBox> {
    const { content, layout } = view;
    const boxes: Array<DrawnBox> = [];
    let above: Omit<DrawnBox, "size"> | null = null;
    /** Ends the box above where the next thing starts. */
    const endAt = (top: number | null) => {
      if (above !== null) {
        boxes.push({ ...above, size: (top ?? above.bottom) - above.top });
        above = null;
      }
    };
    const readPart = (part: ListPart) => {
      if (part.kind === "gap") {
        const element = this.#gaps.get(part.key);
        if (element !== undefined && isShown(element)) {
          endAt(element.getBoundingClientRect().top - screenTop);
        }
      } else if (part.kind === "row") {
        const rects = this.#rowRects(view, part.row);
        if (rects.length > 0) {
          const top = Math.min(...rects.map((rect) => rect.top)) - screenTop;
          const bottom = Math.max(...rects.map((rect) => rect.bottom)) - screenTop;
          endAt(top);
          above = { row: part.row, group: null, key: keyAt(content, part.row), top, bottom };
        }
      } else {
        // The group's own top, since its heading may be stuck to the top of the screen.
        const top = (this.#groups.get(part.group)?.getBoundingClientRect().top ?? 0) - screenTop;
        const bottom = top + (layout.headings?.size(part.group) ?? 0);
        endAt(top);
        above = { row: null, group: part.group, key: null, top, bottom };
        part.parts.forEach(readPart);
      }
    };
    parts.forEach(readPart);
    endAt(null);
    return boxes;
  }

  /** Records the sizes of what's drawn, in a list that measures. Says whether any was news. */
  record<Row>({ measured }: LongListView<Row>, boxes: ReadonlyArray<DrawnBox>): boolean {
    let news = false;
    for (const { row, group, key, size } of boxes) {
      const track = group === null ? (key === null ? null : measured.rows) : measured.headings;
      news = (track?.measure(group ?? row ?? 0, size) ?? false) || news;
    }
    return news;
  }

  /**
   * Sizes every gap to the rows it stands for. Those above what's drawn take up the `slack`, the
   * nearest first. In a list taller than a browser can scroll, those below give up what doesn't
   * fit, the farthest first. Returns the slack they took, which is less when there's too little,
   * and whether any changed size.
   */
  sizeGaps<Row>(
    view: LongListView<Row>,
    parts: ReadonlyArray<ListPart>,
    slack: number,
    viewport: number,
  ): SizedGaps {
    const { layout, range } = view;
    const above: Array<ListGap> = [];
    const below: Array<ListGap> = [];
    let passed = false;
    for (const part of parts) {
      if (part.kind === "group") {
        passed ||= part.group >= range.groupTo;
        for (const inside of part.parts) {
          if (inside.kind === "gap") {
            (passed ? below : above).push(inside);
          } else {
            passed ||= inside.row >= range.from;
          }
        }
        passed ||= part.group >= range.groupFrom;
      } else if (part.kind === "gap") {
        (passed || part.key === "trail" ? below : above).push(part);
      } else {
        passed ||= part.row >= range.from;
      }
    }
    const over = this.#sizeAll(view, above.toReversed(), slack);
    const taken = slack - over.left;
    const { height } = longScroll(layout.total, viewport);
    const under = this.#sizeAll(
      view,
      below.toReversed(),
      height < layout.total ? height - layout.total - taken : 0,
    );
    return { taken, resized: over.resized || under.resized };
  }

  /**
   * Sizes `gaps` with `extra` pixels more or fewer between them, from the first on. Returns what
   * was left to take once they were all empty.
   */
  #sizeAll<Row>(view: LongListView<Row>, gaps: ReadonlyArray<ListGap>, extra: number) {
    let left = extra;
    let resized = false;
    for (const gap of gaps) {
      const size = gapSize(view.layout, gap) + left;
      left = Math.min(0, size);
      const element = this.#gaps.get(gap.key);
      const height = `${Math.max(0, size)}px`;
      if (element !== undefined && element.style.height !== height) {
        resized = true;
        element.style.height = height;
        element.style.display = size > 0 ? "" : "none";
      }
    }
    return { left, resized };
  }
}

function setOrDelete<Key, Value>(map: Map<Key, Value>, key: Key, value: Value | null): void {
  if (value === null) {
    map.delete(key);
  } else {
    map.set(key, value);
  }
}

/** Whether a gap takes room: an empty one is hidden, so the space between rows isn't doubled. */
function isShown(gap: HTMLElement): boolean {
  return gap.style.display !== "none";
}
