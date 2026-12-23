import { gapSize, knownTrack, listLayout, listParts } from "@graffiti/shared/long-list/index.ts";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";

/** A column of a `LongGrid`. Its width is known, so the rest are placed without drawing it. */
export interface LongGridColumn {
  readonly id: string;
  /** In pixels. */
  readonly width: number;
  /** Takes the room that's left when every column fits. */
  readonly fill?: boolean | undefined;
  /** Stays on screen at the start or the end while the rest scroll sideways. */
  readonly pinned?: "start" | "end" | undefined;
}

/** What a row draws across, in order: a column, or the space for those that aren't drawn. */
export type GridColumnPart<Column> =
  | {
      readonly kind: "column";
      readonly column: Column;
      /** Its place among all the grid's columns. */
      readonly index: number;
      /** For a pinned one, how far from its edge of the grid it stops. */
      readonly inset: number;
    }
  | { readonly kind: "gap"; readonly key: string; readonly width: number };

/** How wide a screen the server draws columns for, since it can't know the reader's. */
const SERVER_WIDTH = 1500;
/** How far past the screen columns are drawn on each side, at most. More are drawn halfway through it. */
const NEAR = 400;

/** The stretch of the unpinned columns that's drawn, in pixels. */
interface DrawnStretch {
  readonly left: number;
  readonly right: number;
}

interface GridColumns<Column> {
  readonly parts: ReadonlyArray<GridColumnPart<Column>>;
  /** Every column's width together. */
  readonly width: number;
  readonly reveal: (id: string) => void;
}

/**
 * The columns near the screen, with the pinned ones and the one in `kept` always among them, and
 * `reveal`, which scrolls sideways just far enough to show one.
 */
export function useGridColumns<Column extends LongGridColumn>(
  columns: ReadonlyArray<Column>,
  kept: string | null,
  scroller: RefObject<HTMLElement | null>,
): GridColumns<Column> {
  const { starts, middle, ends, layout } = useMemo(() => {
    const between = columns.filter((column) => column.pinned === undefined);
    return {
      starts: columns.filter((column) => column.pinned === "start"),
      middle: between,
      ends: columns.filter((column) => column.pinned === "end"),
      layout: listLayout(knownTrack(between.length, (index) => between[index]?.width ?? 0)),
    };
  }, [columns]);
  const pinnedWidth = widthOf(starts) + widthOf(ends);
  const [drawn, setDrawn] = useState<DrawnStretch>({ left: 0, right: SERVER_WIDTH });

  const draw = useCallback(() => {
    const element = scroller.current;
    if (element === null) {
      return;
    }
    const left = element.scrollLeft;
    const right = left + element.clientWidth - pinnedWidth;
    const near = Math.min(NEAR, element.clientWidth / 2);
    setDrawn((now) =>
      now.left <= Math.max(0, left - near / 2) &&
      now.right >= Math.min(layout.total, right + near / 2) &&
      now.right <= right + 2 * NEAR
        ? now
        : { left: Math.max(0, left - near), right: right + near },
    );
  }, [scroller, pinnedWidth, layout]);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) {
      return undefined;
    }
    // At once, so the columns are on the page before the frame that shows them.
    const onScroll = () => flushSync(draw);
    const resized = new ResizeObserver(draw);
    resized.observe(element);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      resized.disconnect();
      element.removeEventListener("scroll", onScroll);
    };
  }, [scroller, draw]);

  const range = useMemo(() => layout.within(drawn.left, drawn.right), [layout, drawn]);
  const keptAt = middle.findIndex((column) => column.id === kept);
  // One that's drawn anyway changes nothing, so moving between those doesn't draw every row again.
  const keptIndex = keptAt >= range.from && keptAt < range.to ? -1 : keptAt;
  const parts = useMemo((): ReadonlyArray<GridColumnPart<Column>> => {
    const all: Array<GridColumnPart<Column>> = [];
    let inset = 0;
    starts.forEach((column, index) => {
      all.push({ kind: "column", column, index, inset });
      inset += column.width;
    });
    for (const part of listParts(layout, range, keptIndex < 0 ? [] : [keptIndex])) {
      if (part.kind === "gap") {
        const width = gapSize(layout, part);
        if (width > 0) {
          all.push({ kind: "gap", key: part.key, width });
        }
      } else if (part.kind === "row") {
        const column = middle[part.row];
        if (column !== undefined) {
          all.push({ kind: "column", column, index: starts.length + part.row, inset: 0 });
        }
      }
    }
    inset = widthOf(ends);
    ends.forEach((column, index) => {
      inset -= column.width;
      all.push({ kind: "column", column, index: starts.length + middle.length + index, inset });
    });
    return all;
  }, [starts, middle, ends, layout, range, keptIndex]);

  const reveal = useCallback(
    (id: string) => {
      const element = scroller.current;
      const index = middle.findIndex((column) => column.id === id);
      if (element === null || index < 0) {
        return;
      }
      const left = layout.rowStart(index);
      const right = layout.rowEnd(index);
      const room = element.clientWidth - pinnedWidth;
      if (left < element.scrollLeft || right - left > room) {
        element.scrollTo({ left });
      } else if (right > element.scrollLeft + room) {
        element.scrollTo({ left: right - room });
      }
    },
    [scroller, middle, layout, pinnedWidth],
  );
  return { parts, width: pinnedWidth + layout.total, reveal };
}

function widthOf(columns: ReadonlyArray<LongGridColumn>): number {
  return columns.reduce((width, column) => width + column.width, 0);
}
