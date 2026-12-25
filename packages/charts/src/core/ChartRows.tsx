import { isElement } from "@graffiti/shared/dom.ts";
import {
  followsEnd,
  longScroll,
  scrolledTo,
  scrollToShow,
} from "@graffiti/shared/long-list/index.ts";
import type { ScrollPlace } from "@graffiti/shared/long-list/index.ts";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode, Ref, UIEvent } from "react";

import type { ChartInterval } from "../internal/scale.ts";
import { Chart } from "./Chart.tsx";
import type { ChartAxis, ChartFrame, ChartHandle, ChartProps } from "./Chart.tsx";
import { useElementHeight, useElementWidth } from "./internal/canvas.ts";
import {
  ROW_INDENT,
  ROW_NAME_LINE,
  ROW_STACK_WIDTH,
  rowGeometry,
  chartRowsViewport,
  chartRowWindow,
} from "./internal/rows.ts";
import type { ChartRowGeometry } from "./internal/rows.ts";
import { createChartStore } from "./internal/store.ts";
import type { ChartStore } from "./internal/store.ts";
import { chartTransform } from "./internal/transform.ts";
import type { ChartTransform } from "./internal/transform.ts";
import type { ChartRowTree } from "./internal/tree.ts";
import type { ChartToken } from "./paint.ts";
import type { ChartBox, ChartMark } from "./scene.ts";

import classes from "./ChartRows.module.css";

export { flattenChartTree } from "./internal/rows.ts";
export type { ChartTreeRow } from "./internal/rows.ts";
export { useChartTree } from "./internal/tree.ts";
export type { ChartRowTree, ChartTree, ChartTreeSource } from "./internal/tree.ts";

/** The transform of a plot with no size yet. */
const NO_PLOT = chartTransform({ x: [0, 1], y: [0, 1] }, 0, 0, false);

/** How rows lay out their marks: the rows on screen, from row `first`, at `rowHeight` pixels each. */
export type ChartRowsLayout<R, D> = (
  rows: ReadonlyArray<R>,
  first: number,
  frame: ChartFrame & { readonly rowHeight: number },
) => ReadonlyArray<ChartMark<D>>;

/**
 * Rows `ChartRows` reads a window of at a time: an array, or a source that makes each row only when
 * it's asked for, so millions of log lines cost nothing until they're on screen.
 */
export interface ChartRowSource<R> {
  readonly length: number;
  slice(from: number, to: number): ReadonlyArray<R>;
}

/** Where a row's name goes when names stack above their marks. */
export type ChartRowStackedName = "line" | "inside" | "none";

/** What a primitive can ask of its rows from outside: scroll one into view. */
export interface ChartRowsHandle {
  /** Scrolls just enough to show row `row`, or puts it in the middle of the screen. */
  scrollToRow(row: number, align?: "nearest" | "center"): void;
}

/** A column of DOM after the marks, a cell per row: an author, a short SHA, a time. */
export interface ChartRowColumn<R> {
  readonly id: string;
  /** Its width in pixels, or `"fill"` for what the plot leaves, when the plot has a `width`. */
  readonly width: number | "fill";
  readonly cell: (row: R, index: number) => ReactNode;
}

export interface ChartRowsProps<R, D> extends Omit<
  ChartProps<D>,
  "layout" | "y" | "view" | "rows" | "height" | "reveal" | "ref"
> {
  /**
   * The x view, for a primitive that keeps it, told of changes through `onViewChange`; the rows keep
   * y themselves, as they scroll.
   */
  view?: { readonly x?: ChartInterval | undefined } | undefined;
  rows: ChartRowSource<R>;
  rowKey: (row: R) => string;
  /**
   * The tallest the whole thing grows before its rows scroll, in pixels, with the header and the
   * footer inside it. Fewer rows than fit draw a shorter box.
   */
  maxHeight: number;
  rowHeight?: number | undefined;
  x: ChartAxis;
  /**
   * Places a row's marks, with y in pixels from the first row's top (`index * rowHeight`). Keep its
   * identity stable, as `Chart`'s `layout`.
   */
  layout: ChartRowsLayout<R, D>;
  /** A row's name, as DOM people can select, copy, and find with the browser's search. */
  name?: ((row: R, index: number) => ReactNode) | undefined;
  /** The names' column beside the marks, in pixels. */
  nameWidth?: number | undefined;
  /** Columns of DOM after the marks, as the names are before them. */
  columns?: ReadonlyArray<ChartRowColumn<R>> | undefined;
  /**
   * Whether clicking a row, or Enter or Space on it, selects the mark whose id is the row's key,
   * as clicking the mark does; clicking the selected row lets it go. Give it a controlled
   * `selected`. A row whose key no mark has folds instead, when it has children.
   */
  selectableRows?: boolean | undefined;
  /**
   * How the rows fold (`useChartTree`): names indent by depth behind a caret, and Left and Right
   * fold and unfold a row or move to its parent and first child.
   */
  tree?: ChartRowTree<R> | undefined;
  /**
   * Whether, when the rows are narrower than `ROW_STACK_WIDTH`, each name moves onto a line of its
   * own above its marks, at full width, with the marks across the whole width under it. On by
   * default; off where the names are the content and the marks a narrow strip, like a log's lines.
   */
  stackNames?: boolean | undefined;
  /**
   * Where a row's name goes when names stack: on a line of its own above its marks (`"line"`, the
   * default), inside its row over the marks, for a heading whose row holds none (`"inside"`), or
   * nowhere, for a row that carries on the one above, like a lane's second row of overlapping
   * bars (`"none"`). Keep its identity stable; it's read for every row.
   */
  stackedName?: ((row: R) => ChartRowStackedName) | undefined;
  /**
   * The row a mark's id sits in, so the keys can move to a row that isn't laid out yet, and the
   * selected row, the row under the pointer, and `linkedRows` are washed across names and marks.
   * A row that carries on the one above (`stackedName` says `"none"`) washes with it.
   */
  rowOf?: ((id: string) => number) | undefined;
  /** Ids in rows another chart points at, washed as the row under the pointer is. */
  linkedRows?: ReadonlyArray<string> | undefined;
  /**
   * Above the rows, sticky as they scroll, over the marks: the time axis, column headings. A
   * function is handed the plot's transform and drawn again as the view zooms or pans, for
   * headings placed in plot pixels: give it a box of the height it needs.
   */
  header?: ReactNode | ((transform: ChartTransform) => ReactNode) | undefined;
  /** What the names' column is, beside the header's last line: "Cohort". */
  nameHeader?: ReactNode | undefined;
  /** Under the rows, over the marks like the header: a legend. */
  footer?: ReactNode | undefined;
  /** Told which rows are on screen as they scroll, `to` not included. */
  onView?: ((rows: { readonly from: number; readonly to: number }) => void) | undefined;
  /** Whether the rows keep to their end as more arrive: a log's live tail. */
  following?: boolean | undefined;
  /** Told when someone scrolls away from the end, or back to it. The page keeps `following`. */
  onFollowing?: ((following: boolean) => void) | undefined;
  ref?: Ref<ChartRowsHandle> | undefined;
}

/**
 * Rows of marks beside their names, for millions of log lines or thousands of spans: only the
 * rows on screen are laid out and drawn, names and `columns` as DOM text and marks on one canvas,
 * inside one scroll box. Scrolling moves the canvas' view; it lays out again once per chunk of
 * rows. Narrower than `ROW_STACK_WIDTH`, each name sits on its own line above its marks, which
 * span the width; the header and footer follow the marks either way. With `selectableRows` or a
 * `tree`, the rows are a grid the keys move through, as well as the marks.
 */
export function ChartRows<R, D>(props: ChartRowsProps<R, D>): ReactElement {
  const { rows, rowKey, layout, name, rowOf, stackedName, tree, columns } = props;
  const rowHeight = props.rowHeight ?? 24;
  const [box, width] = useElementWidth<HTMLDivElement>();
  const stacked =
    name !== undefined && props.stackNames !== false && width > 0 && width < ROW_STACK_WIDTH;
  const nameWidth = name && !stacked ? (props.nameWidth ?? 240) : 0;
  // A column that fills takes what a plot of a fixed width leaves; the rest are as wide as they say.
  const fills = columns?.some((column) => column.width === "fill") ?? false;
  const fixedColumns = (columns ?? []).reduce(
    (sum, column) => sum + (column.width === "fill" ? 0 : column.width),
    0,
  );
  const plotWidth = props.width;
  const geometry = useMemo(
    () =>
      rowGeometry(
        rows.length,
        rowHeight,
        stacked,
        stackedName
          ? (index) => rows.slice(index, index + 1).some((row) => stackedName(row) !== "line")
          : undefined,
      ),
    [rows, rowHeight, stacked, stackedName],
  );
  const total = geometry.total;
  const [headerBox, headerHeight] = useElementHeight<HTMLDivElement>();
  const [footerBox, footerHeight] = useElementHeight<HTMLDivElement>();
  const viewport = chartRowsViewport(
    props.maxHeight - headerHeight - footerHeight,
    geometry,
    rowHeight,
  );
  const scroller = useRef<HTMLDivElement | null>(null);
  const chart = useRef<ChartHandle | null>(null);
  const grid = useRef<HTMLDivElement | null>(null);
  const [place, setPlace] = useState<ScrollPlace>({ scrollTop: 0, rowsTop: 0 });
  // The same, for events that come before the scroll they follow is drawn.
  const latest = useRef(place);
  const placeRows = (next: ScrollPlace) => {
    latest.current = next;
    setPlace(next);
  };
  const scroll = longScroll(total, viewport);
  // Pixels of the rows above the screen, which past the scroll box's limit isn't where it scrolls to.
  const scrollTop = Math.max(0, Math.min(total - viewport, place.rowsTop));
  const visibleFrom = geometry.rowAt(scrollTop);
  const visibleTo = Math.min(rows.length, geometry.rowAt(scrollTop + viewport - 1) + 1);
  const laidOut = chartRowWindow(visibleFrom * rowHeight, viewport, rowHeight, rows.length);
  const frameRows = useMemo(
    () => ({ from: laidOut.from, to: laidOut.to, height: rowHeight }),
    [laidOut.from, laidOut.to, rowHeight],
  );

  const scrollTo = (top: number) => {
    const element = scroller.current;
    if (element) {
      const rowsTop = Math.max(0, Math.min(total - viewport, top));
      element.scrollTop = scroll.toScroll(rowsTop);
      placeRows({ scrollTop: element.scrollTop, rowsTop });
    }
  };
  const { following = false, onFollowing } = props;
  const tellFollowing = (moved: number) => {
    const follows = followsEnd(total - viewport - latest.current.rowsTop, moved);
    if (follows !== following) {
      onFollowing?.(follows);
    }
  };
  /** Scrolls for someone who asked to be elsewhere, which leaves the end or comes back to it. */
  const goTo = (top: number) => {
    const { rowsTop } = latest.current;
    scrollTo(top);
    tellFollowing(latest.current.rowsTop - rowsTop);
  };
  const scrollToRow = (row: number, align: "nearest" | "center" = "nearest") => {
    const top = geometry.start(row);
    const bottom = geometry.top(row) + rowHeight;
    if (align === "center") {
      goTo(top - (viewport - (bottom - top)) / 2);
      return;
    }
    const next = scrollToShow(scrollTop, viewport, top, bottom);
    if (next !== null) {
      goTo(next);
    }
  };

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const next = scrolledTo(latest.current, event.currentTarget.scrollTop, scroll, viewport);
    const moved = next.rowsTop - latest.current.rowsTop;
    if (moved === 0) {
      return;
    }
    placeRows(next);
    tellFollowing(moved);
  };
  // Scrolling past the box's limit leaves it out of step with the rows, which shows only in the bar.
  // Once it rests, or the rows change under it, the box moves to where the rows are.
  const keepInStep = () => {
    const element = scroller.current;
    const { rowsTop } = latest.current;
    if (element && Math.abs(element.scrollTop - scroll.toScroll(rowsTop)) >= 1) {
      scrollTo(rowsTop);
    }
  };
  useLayoutEffect(() => {
    if (following) {
      scrollTo(total - viewport);
    } else {
      keepInStep();
    }
    // Only as the rows or the box change size, not as they scroll.
  }, [following, total, viewport]);

  const reveal = rowOf
    ? (id: string) => {
        const row = rowOf(id);
        if (row < 0) {
          return false;
        }
        scrollToRow(row);
        return true;
      }
    : undefined;

  // The gridlines start under each name that sits on a line above its marks, never through it.
  const gridGaps = useMemo(
    () =>
      geometry.stacked
        ? Array.from({ length: frameRows.to - frameRows.from }, (_, at) => frameRows.from + at)
            .filter((index) => geometry.hasLine(index))
            .map((index): ChartInterval => [geometry.start(index), geometry.top(index)])
        : undefined,
    [geometry, frameRows],
  );

  const chartLayout = useCallback(
    (frame: ChartFrame) => {
      const laid = layout(rows.slice(frameRows.from, frameRows.to), frameRows.from, {
        ...frame,
        rowHeight,
      });
      return geometry.stacked ? laid.map((mark) => placeMark(mark, geometry)) : laid;
    },
    [layout, rows, frameRows, rowHeight, geometry],
  );

  const rowAt = (index: number): R | undefined => rows.slice(index, index + 1)[0];
  // A row that carries on the one above, like a lane's second row of bars, belongs to it.
  const carriesOn = (index: number) => {
    const row = stackedName ? rowAt(index) : undefined;
    return row !== undefined && stackedName?.(row) === "none";
  };
  const rowSpan = (index: number) => {
    let from = index;
    while (from > 0 && carriesOn(from)) {
      from -= 1;
    }
    let to = index;
    while (to + 1 < rows.length && carriesOn(to + 1)) {
      to += 1;
    }
    return { from, to };
  };

  // The selected row, the row under the pointer (over its marks or its name), and the rows other
  // charts point at are washed across the names, the marks, and the columns, so each reads as one
  // row. The washes are DOM behind the canvas, so they sit under the marks, and changing one lays
  // nothing out and draws no mark again.
  const [hoveredRow, setHoveredRow] = useState(-1);
  const [pointedRow, setPointedRow] = useState(-1);
  const { onHover } = props;
  const hoverRow = (datum: D | null, id: string | null) => {
    setHoveredRow(id && rowOf ? rowOf(id) : -1);
    onHover?.(datum, id);
  };
  const selectedRow = props.selected && rowOf ? rowOf(props.selected) : -1;
  const washes = rowWashes(selectedRow, [
    hoveredRow,
    pointedRow,
    ...(rowOf ? (props.linkedRows ?? []).map(rowOf) : []),
  ]);
  const washAt = (row: number, paint: ChartToken) => {
    const span = rowSpan(row);
    return span.to < visibleFrom || span.from >= visibleTo ? null : (
      <div
        key={span.from}
        className={classes.wash}
        data-chart-wash={paint}
        style={{
          top: geometry.start(span.from) - scrollTop,
          height: geometry.top(span.to) + rowHeight - geometry.start(span.from),
          background: `var(--graffiti-chart-${paint})`,
        }}
      />
    );
  };

  const { onView } = props;
  useEffect(() => {
    onView?.({ from: visibleFrom, to: visibleTo });
  }, [onView, visibleFrom, visibleTo]);
  useImperativeHandle(props.ref, () => ({ scrollToRow }));

  // The rows as a grid: one of them takes Tab, the arrow keys move between them, Enter selects,
  // and Left and Right fold. Focus follows a row the keys moved to once it's on screen.
  const interactive = props.selectableRows === true || tree !== undefined;
  const [activeRow, setActiveRow] = useState(-1);
  const focusRow = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (focusRow.current === null) {
      return;
    }
    const element = grid.current?.querySelector<HTMLElement>(
      `[aria-rowindex="${focusRow.current + 1}"]`,
    );
    if (element) {
      focusRow.current = null;
      element.focus({ preventScroll: true });
    }
  });
  const shown = (index: number) => index >= visibleFrom && index < visibleTo;
  const tabRow = shown(activeRow) ? activeRow : shown(selectedRow) ? selectedRow : visibleFrom;
  const moveTo = (index: number) => {
    const next = Math.max(0, Math.min(rows.length - 1, index));
    setActiveRow(next);
    focusRow.current = next;
    scrollToRow(next);
  };
  const pick = (row: R) => {
    const key = rowKey(row);
    if (props.selectableRows && chart.current?.select(key === props.selected ? null : key)) {
      return;
    }
    const open = tree?.expanded(row);
    if (tree && open !== undefined) {
      tree.toggle(row, !open);
    }
  };
  const onRowClick = (event: MouseEvent<HTMLElement>, row: R, index: number) => {
    // Selecting a name's text, or using a link or button inside it, leaves the row as it is.
    const target = isElement(event.target) ? event.target : null;
    const control = target?.closest("a, button, input, select, textarea, [role='button']");
    if (window.getSelection()?.toString() || (control && event.currentTarget.contains(control))) {
      return;
    }
    setActiveRow(index);
    pick(row);
  };
  const onRowKeyDown = (event: KeyboardEvent<HTMLElement>, row: R, index: number) => {
    const open = tree?.expanded(row);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      moveTo(index + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      moveTo(event.key === "Home" ? 0 : rows.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      pick(row);
    } else if (event.key === "ArrowRight" && tree && open !== undefined) {
      if (open) {
        moveTo(index + 1);
      } else {
        tree.toggle(row, true);
      }
    } else if (event.key === "ArrowLeft" && tree) {
      if (open) {
        tree.toggle(row, false);
      } else {
        const depth = tree.depth(row);
        let parent = index - 1;
        while (parent >= 0 && tree.depth(rowAt(parent) ?? row) >= depth) {
          parent -= 1;
        }
        if (parent >= 0) {
          moveTo(parent);
        }
      }
    } else if (event.key === "Escape" && props.selected) {
      chart.current?.select(null);
    } else {
      return;
    }
    event.preventDefault();
  };

  const {
    rows: _rows,
    rowKey: _key,
    layout: _layout,
    name: _name,
    nameWidth: _width,
    columns: _columns,
    selectableRows: _selectable,
    tree: _tree,
    stackNames: _stack,
    stackedName: _stackedName,
    rowOf: _rowOf,
    linkedRows: _linkedRows,
    onHover: _onHover,
    header,
    nameHeader,
    footer,
    maxHeight: _maxHeight,
    rowHeight: _rowHeight,
    onView: _onView,
    following: _following,
    onFollowing: _onFollowing,
    onFocusMark,
    ref: _ref,
    ...chartProps
  } = props;

  // Overlays and DOM over the plot place rows as the layout does; with names stacked, they move too.
  const { overlay, children } = props;
  const placed = (transform: ChartTransform) =>
    geometry.stacked ? placeTransform(transform, geometry) : transform;
  // Where the plot sits: after the names, and before the columns or as wide as it says.
  const plotLeft = nameWidth;
  const columnsLeft = plotWidth === undefined ? null : plotLeft + plotWidth;

  const nameCell = (row: R, index: number) => {
    if (!name) {
      return null;
    }
    const place = stacked ? (stackedName?.(row) ?? "line") : "beside";
    if (place === "none") {
      return null;
    }
    const open = tree?.expanded(row);
    const Caret = open ? CaretDownIcon : CaretRightIcon;
    return (
      <div
        role={interactive ? "gridcell" : undefined}
        className={classes.cell}
        data-chart-row-name={stacked ? "stacked" : "beside"}
        style={{
          top: 0,
          left: 0,
          width: stacked ? undefined : nameWidth,
          right: stacked ? 0 : undefined,
          height: place === "line" ? ROW_NAME_LINE : rowHeight,
          overflow: place === "line" ? "hidden" : undefined,
          paddingLeft: tree ? tree.depth(row) * ROW_INDENT : undefined,
        }}
      >
        {tree ? (
          open === undefined ? (
            <span className={classes.caret} aria-hidden />
          ) : (
            <span
              className={classes.caret}
              aria-hidden
              onClick={(event) => {
                event.stopPropagation();
                tree.toggle(row, !open);
              }}
            >
              <Caret size={10} weight="bold" />
            </span>
          )
        ) : null}
        {name(row, index)}
      </div>
    );
  };
  const columnCells = (row: R, index: number) =>
    columns && columns.length > 0 ? (
      <div
        className={classes.cell}
        style={{
          bottom: 0,
          height: rowHeight,
          right: 0,
          left: fills && columnsLeft !== null ? columnsLeft : undefined,
          width: fills ? undefined : fixedColumns,
        }}
      >
        {columns.map((column) => (
          <div
            key={column.id}
            role={interactive ? "gridcell" : undefined}
            style={{
              display: "flex",
              alignItems: "center",
              height: "100%",
              minWidth: 0,
              ...(column.width === "fill" ? { flex: 1 } : { width: column.width, flex: "none" }),
            }}
          >
            {column.cell(row, index)}
          </div>
        ))}
      </div>
    ) : null;
  const rowElements =
    name || (columns && columns.length > 0)
      ? rows.slice(visibleFrom, visibleTo).map((row, offset) => {
          const index = visibleFrom + offset;
          const key = rowKey(row);
          const open = tree?.expanded(row);
          return (
            <div
              key={key}
              className={`${classes.row}${props.selectableRows ? ` ${classes.picks}` : ""}`}
              style={{
                top: geometry.start(index) - scrollTop,
                height: geometry.top(index) + rowHeight - geometry.start(index),
              }}
              onPointerEnter={() => setPointedRow(index)}
              onPointerLeave={() => setPointedRow((current) => (current === index ? -1 : current))}
              {...(interactive
                ? {
                    role: "row",
                    "aria-rowindex": index + 1,
                    "aria-selected": props.selectableRows ? key === props.selected : undefined,
                    "aria-expanded": open,
                    "aria-level": tree ? tree.depth(row) + 1 : undefined,
                    tabIndex: index === tabRow ? 0 : -1,
                    onClick: (event: MouseEvent<HTMLElement>) => onRowClick(event, row, index),
                    onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
                      onRowKeyDown(event, row, index),
                  }
                : {})}
            >
              {nameCell(row, index)}
              {columnCells(row, index)}
            </div>
          );
        })
      : null;

  // A header that follows the plot reads its transform from a store only it renders from. Until
  // there's a plot it's drawn for an empty one, so it keeps its height from the first paint.
  const [plotTransform] = useState(() => createChartStore<ChartTransform>(NO_PLOT));
  const follows = typeof header === "function";
  const edges = { marginLeft: nameWidth, marginRight: fills ? undefined : fixedColumns };
  return (
    <div ref={box}>
      {header ? (
        <div
          ref={headerBox}
          style={{ ...edges, position: "relative", width: fills ? plotWidth : undefined }}
        >
          {nameHeader && nameWidth > 0 ? (
            <div
              className={classes.cell}
              style={{ bottom: 0, left: -nameWidth, width: nameWidth, height: rowHeight }}
            >
              {nameHeader}
            </div>
          ) : null}
          {typeof header === "function" ? (
            <FollowingHeader transform={plotTransform} render={header} />
          ) : (
            header
          )}
        </div>
      ) : null}
      <div
        ref={scroller}
        onScroll={onScroll}
        onScrollEnd={keepInStep}
        style={{ height: viewport, overflowY: "auto", overflowX: "hidden", position: "relative" }}
      >
        <div style={{ height: scroll.height, position: "relative" }}>
          <div style={{ position: "sticky", top: 0, height: viewport }}>
            {[...washes].map(([row, paint]) => washAt(row, paint))}
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: plotLeft,
                ...(plotWidth === undefined ? { right: fixedColumns } : { width: plotWidth }),
              }}
            >
              <Chart<D>
                {...chartProps}
                ref={chart}
                onTransform={follows ? plotTransform.set : undefined}
                onHover={hoverRow}
                height={viewport}
                layout={chartLayout}
                rows={frameRows}
                gridGaps={gridGaps}
                overlay={
                  overlay
                    ? (ctx, transform, theme, cursor) =>
                        overlay(ctx, placed(transform), theme, cursor)
                    : undefined
                }
                y={{ domain: [0, Math.max(total, viewport)], direction: "down" }}
                view={{ x: props.view?.x, y: [scrollTop, scrollTop + viewport] }}
                reveal={reveal}
                onFocusMark={(id, extent) => {
                  if (extent) {
                    const next = scrollToShow(scrollTop, viewport, extent.y, extent.y + extent.h);
                    if (next !== null) {
                      goTo(next);
                    }
                  }
                  onFocusMark?.(id, extent);
                }}
              >
                {children ? (transform) => children(placed(transform)) : undefined}
              </Chart>
            </div>
            {rowElements ? (
              <div
                ref={grid}
                className={classes.rows}
                role={interactive ? (tree ? "treegrid" : "grid") : undefined}
                aria-label={interactive ? props.label : undefined}
                aria-rowcount={interactive ? rows.length : undefined}
              >
                {rowElements}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {footer ? (
        <div
          ref={footerBox}
          style={{ ...edges, paddingTop: "var(--graffiti-section-heading-gap)" }}
        >
          {footer}
        </div>
      ) : null}
    </div>
  );
}

/** A header drawn from the plot's transform, again each time it changes. */
function FollowingHeader({
  transform,
  render,
}: {
  transform: ChartStore<ChartTransform>;
  render: (transform: ChartTransform) => ReactNode;
}): ReactNode {
  const current = useSyncExternalStore(transform.subscribe, transform.get, transform.get);
  return <div style={{ position: "relative", overflow: "hidden" }}>{render(current)}</div>;
}

/**
 * Each washed row's paint: the selected row in the selection's, and the hovered and linked rows in
 * the hover's, so a selected row never reads as hovered. Rows that aren't shown (-1) are left out.
 */
function rowWashes(selected: number, lit: ReadonlyArray<number>): Map<number, ChartToken> {
  const washes = new Map<number, ChartToken>();
  for (const row of lit) {
    if (row >= 0) {
      washes.set(row, "hover");
    }
  }
  if (selected >= 0) {
    washes.set(selected, "selection");
  }
  return washes;
}

/** A transform that places rows as `geometry` does, for overlays drawn with a layout's ys. */
function placeTransform(transform: ChartTransform, geometry: ChartRowGeometry): ChartTransform {
  return {
    ...transform,
    y: (value) => transform.y(geometry.place(value)),
    invertY: (px) => geometry.unplace(transform.invertY(px)),
  };
}

/** A mark a layout placed with uniform rows, moved to where `geometry` puts its rows. */
function placeMark<D>(mark: ChartMark<D>, geometry: ChartRowGeometry): ChartMark<D> {
  switch (mark.kind) {
    case "rect": {
      const from = geometry.place(Math.min(mark.y, mark.y + mark.h));
      const to = geometry.placeEnd(Math.max(mark.y, mark.y + mark.h));
      return { ...mark, y: from, h: to - from };
    }
    case "point":
    case "text":
      return { ...mark, y: geometry.place(mark.y) };
    case "card": {
      const from = geometry.place(mark.y);
      return { ...mark, y: from, h: geometry.placeEnd(mark.y + mark.h) - from };
    }
    case "rule":
      return mark.axis === "y" ? { ...mark, at: geometry.placeEnd(mark.at) } : mark;
    case "path":
      return {
        ...mark,
        points: mark.points.map(([x, y]) => [x, geometry.place(y)] as const),
        close:
          mark.close && "baseline" in mark.close
            ? { baseline: geometry.place(mark.close.baseline) }
            : mark.close && {
                along: mark.close.along.map(([x, y]) => [x, geometry.place(y)] as const),
              },
      };
    case "custom": {
      const from = geometry.place(mark.box.y);
      const to = geometry.placeEnd(mark.box.y + mark.box.h);
      return {
        ...mark,
        box: { ...mark.box, y: from, h: to - from },
        draw: (ctx, transform, theme, pictures) =>
          mark.draw(ctx, placeTransform(transform, geometry), theme, pictures),
        hit:
          mark.hit &&
          ((px, py, transform) => mark.hit?.(px, py, placeTransform(transform, geometry)) ?? false),
        outline:
          mark.outline &&
          ((ctx: CanvasRenderingContext2D, transform: ChartTransform) =>
            mark.outline?.(ctx, placeTransform(transform, geometry))),
      };
    }
    case "indexed": {
      const placeBox = (box: ChartBox): ChartBox => {
        const from = geometry.place(box.y);
        return { ...box, y: from, h: geometry.placeEnd(box.y + box.h) - from };
      };
      return {
        ...mark,
        box: placeBox(mark.box),
        draw:
          mark.draw &&
          ((ctx, transform, theme, pictures) =>
            mark.draw?.(ctx, placeTransform(transform, geometry), theme, pictures)),
        partAt: (px, py, transform) => mark.partAt(px, py, placeTransform(transform, geometry)),
        boxOf: (id) => {
          const box = mark.boxOf(id);
          return box && placeBox(box);
        },
        toward:
          mark.toward &&
          ((x, y, direction) => mark.toward?.(x, geometry.unplace(y), direction) ?? null),
        outline:
          mark.outline &&
          ((ctx, id, transform) => mark.outline?.(ctx, id, placeTransform(transform, geometry))),
      };
    }
  }
}
