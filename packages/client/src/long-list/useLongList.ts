import { gapSize, listParts, MAX_SCROLL_HEIGHT } from "@graffiti/shared/long-list/index.ts";
import type { ListLayout, ListPart } from "@graffiti/shared/long-list/index.ts";
import { useRouter } from "@void/react";
import { useImperativeHandle, useLayoutEffect, useMemo, useState } from "react";
import type { Ref } from "react";

import { LongListController } from "./controller.ts";
import type { LongListEvents, RowAlign, RowMatch } from "./controller.ts";
import type { ListEnd, LoadRows } from "./ends.ts";
import { changedView, firstView } from "./view.ts";
import type { LongListContent } from "./view.ts";

/** What a page can ask of a long list. Each says whether the list has that row. */
export interface LongListHandle {
  /** Brings a row on screen, drawn or not: just far enough, or to the top or the middle. */
  scrollTo(key: string, align?: RowAlign): boolean;
  /** Brings a row on screen and moves the focus to it. */
  focus(key: string): boolean;
  /** Goes to the end, and follows it when the list does (`follow`). */
  toEnd(): void;
  /** Every place some text comes up in its rows' `rowText`, drawn or not. `FindBar` steps through them. */
  find(query: string): ReadonlyArray<RowMatch>;
  /** Whether something on the page is inside a row. */
  isInRow(node: Node, key: string): boolean;
}

/** How a long list behaves, beside what it shows. */
export interface LongListBehavior {
  /**
   * `"end"` opens at the end and follows new rows there, until someone scrolls up; reaching the
   * end again follows it again.
   */
  readonly follow?: "end" | undefined;
  /** Told as following starts and stops, for a button that counts what's new. */
  readonly onFollowing?: ((following: boolean) => void) | undefined;
  /** Loads the rows before the first, as they come near; null once there are none. */
  readonly loadBefore?: LoadRows | null | undefined;
  /** Loads the rows after the last, as they come near; null once there are none. */
  readonly loadAfter?: LoadRows | null | undefined;
  readonly onView?: LongListEvents["onView"];
}

/** What `useLongList` gives the component that draws it. */
export interface LongListDrawing<Row> {
  readonly list: LongListController<Row>;
  readonly layout: ListLayout;
  /** What to draw, in order. */
  readonly parts: ReadonlyArray<ListPart>;
  /** The gaps' first heights, for the server's HTML. The list sizes them itself from then on. */
  readonly gapHeight: (key: string) => number | undefined;
  /** Whether the last load at each end failed. */
  readonly failed: Readonly<Record<ListEnd, boolean>>;
}

/**
 * Draws a list of any length a screen at a time, for a component to give its markup. See `LongList` for what each part does.
 */
export function useLongList<Row>({
  name,
  targets,
  rowText,
  handle,
  covered = 0,
  wholeUpTo,
  drawNow,
  follow,
  onFollowing,
  loadBefore,
  loadAfter,
  onView,
  rows,
  rowKey,
  rowHeight,
  typicalHeight,
  groups,
}: LongListContent<Row> &
  LongListBehavior & {
    /** What it's called on its page, to come back to where it was left; null to open at its top. */
    readonly name: string | null;
    /** The IDs the address names, from `usePermalinkTargets`. */
    readonly targets: ReadonlyArray<string>;
    /** A row's text, for copying across rows that aren't drawn. */
    readonly rowText?: ((row: Row) => string) | undefined;
    readonly handle?: Ref<LongListHandle> | undefined;
    /** The most rows it draws whole, a few at a time while the browser is idle. */
    readonly wholeUpTo: number;
    /** How much of the top of the page its own headings cover, when it scrolls with the page. */
    readonly covered?: number | undefined;
    /** React DOM's `flushSync`, which only packages that draw may import. */
    readonly drawNow: (draw: () => void) => void;
  }): LongListDrawing<Row> {
  const content = { rows, rowKey, rowHeight, typicalHeight, groups };
  const events: LongListEvents = {
    follow: follow === "end",
    covered,
    wholeUpTo,
    onFollowing,
    onView,
    loadBefore,
    loadAfter,
    targets,
    rowText:
      rowText &&
      ((index) => {
        const row = rows.at(index);
        return row === undefined ? "" : rowText(row);
      }),
  };
  const [view, setView] = useState(() => firstView(content, follow === "end" ? "end" : "top"));
  let current = view;
  if (
    view.content.rows !== rows ||
    view.content.groups !== groups ||
    view.content.rowHeight !== rowHeight
  ) {
    current = changedView(view, content);
    setView(current);
  }
  // The page the list was first drawn for: the router's own address changes before it unmounts.
  const router = useRouter();
  const [list] = useState(
    () =>
      new LongListController(name === null ? null : { page: router.path, name }, current, events),
  );
  const { layout, range, kept } = current;
  const parts = useMemo(
    () =>
      listParts(
        layout,
        range,
        kept.map((row) => row.index),
      ),
    [layout, range, kept],
  );
  const [first] = useState(
    () =>
      new Map(
        parts.flatMap((part) =>
          (part.kind === "group" ? part.parts : [part]).flatMap((each) =>
            each.kind === "gap"
              ? // A list that opens at its end has nothing to show above it until it's scrolled there.
                [
                  [
                    each.key,
                    follow === "end" && each.key === "lead"
                      ? 0
                      : Math.min(MAX_SCROLL_HEIGHT, gapSize(layout, each)),
                  ] as const,
                ]
              : [],
          ),
        ),
      ),
  );
  const [failed, setFailed] = useState({ before: false, after: false });

  useLayoutEffect(() => list.commit(current, parts, events));
  useLayoutEffect(
    () =>
      list.attach({
        draw: setView,
        now: drawNow,
        loaded: (end, isFailed) =>
          setFailed((now) => (now[end] === isFailed ? now : { ...now, [end]: isFailed })),
      }),
    [list, drawNow],
  );
  useImperativeHandle(
    handle,
    () => ({
      scrollTo: (key, align) => list.scrollTo(key, align),
      focus: (key) => list.focus(key),
      toEnd: () => list.toEnd(),
      find: (query) => list.find(query),
      isInRow: (node, key) => list.nodes.isInRow(node, key),
    }),
    [list],
  );
  return { list, layout, parts, gapHeight: (key) => first.get(key), failed };
}
