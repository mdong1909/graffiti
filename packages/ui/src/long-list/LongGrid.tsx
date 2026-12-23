import { rowId, useLongList } from "@graffiti/client/long-list/index.ts";
import type {
  ListEnd,
  LongListBehavior,
  LongListNodes,
  RowAlign,
} from "@graffiti/client/long-list/index.ts";
import { isElement } from "@graffiti/shared/dom.ts";
import type {
  ListGap,
  ListGroup,
  ListPart,
  LongListRows,
} from "@graffiti/shared/long-list/index.ts";
import {
  Fragment,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactNode, Ref } from "react";
import { flushSync } from "react-dom";

import { Placeholder, PlaceholderText } from "../loading/Placeholder.tsx";
import { usePermalinkTargets } from "../permalink.ts";
import { gridKeyMove } from "./gridKeys.ts";
import { GridCell, GridRow, partKey } from "./GridRow.tsx";
import { ListFailure } from "./ListFailure.tsx";
import { ListGapSpace } from "./ListGapSpace.tsx";
import type { LongRowSize } from "./LongList.tsx";
import { LongRow } from "./LongRow.tsx";
import { useGridColumns } from "./useGridColumns.ts";
import type { LongGridColumn } from "./useGridColumns.ts";

import classes from "./LongGrid.module.css";

export type { LongGridColumn } from "./useGridColumns.ts";

/** How tall the headings' row is. Rows and groups stop under it. */
const HEAD_HEIGHT = 34;
/**
 * The most cells a grid draws whole, so the browser's own find reaches them all. 8,000 cells are
 * ready within a frame and 60 fps to scroll; a phone needs a quarter of a second to paint them.
 */
const WHOLE_CELLS = 8000;
/** How many placeholder rows stand for the next page. */
const WAITING_ROWS = 3;

type GridVars = CSSProperties & Record<"--long-grid-width" | "--long-grid-head", string>;

/** What a page can ask of a `LongGrid`. Each says whether the grid has that row. */
export interface LongGridHandle {
  /** Brings a row on screen, drawn or not. */
  scrollTo(key: string, align?: RowAlign): boolean;
  /** Brings a cell on screen and moves the focus to it. */
  focus(key: string, column: string): boolean;
}

export type LongGridProps<Row, Column extends LongGridColumn> = LongListBehavior &
  LongRowSize<Row> & {
    /** What it's a grid of, for screen readers. */
    label: string;
    rows: LongListRows<Row>;
    /** A row's own ID; a permalink's when rows have one, as `LongList` takes it. */
    rowKey: (row: Row) => string;
    /** Its columns, in order, any pinned to the start first and to the end last. Keep it stable. */
    columns: ReadonlyArray<Column>;
    heading: (column: Column) => ReactNode;
    /** Draws a cell. */
    children: (row: Row, column: Column) => ReactNode;
    groups?: ReadonlyArray<ListGroup> | undefined;
    groupHeading?: ((group: ListGroup) => ReactNode) | undefined;
    rowText?: ((row: Row) => string) | undefined;
    /**
     * How tall it is before it scrolls inside itself, both ways. Without one it's as tall as its
     * rows and scrolls with the page, its headings with it, and only sideways by itself.
     */
    maxHeight?: CSSProperties["maxHeight"];
    ref?: Ref<LongGridHandle> | undefined;
  };

/**
 * Rows and columns of any number, drawing only the cells near the screen. Headings stay at the
 * top, and pinned columns at the sides. The arrow keys move between cells, as in any grid: Tab
 * comes to the one last focused, and Enter goes inside it, to its first control; Escape comes back.
 * Everything a `LongList` does for its rows, this does too. A page's table is built on it.
 */
export function LongGrid<Row, Column extends LongGridColumn>({
  label,
  rows,
  columns,
  heading,
  children,
  groupHeading,
  maxHeight,
  ref,
  rowKey,
  groups,
  loadBefore,
  loadAfter,
  ...content
}: LongGridProps<Row, Column>) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ key: string; column: string } | null>(null);
  const [inside, setInside] = useState(false);
  const goingTo = useRef<{ key: string; column: string } | null>(null);
  const { parts: across, width, reveal } = useGridColumns(columns, active?.column ?? null, root);
  const { list, parts, gapHeight, failed } = useLongList<Row>({
    ...content,
    name: label,
    rows,
    rowKey,
    groups,
    loadBefore,
    loadAfter,
    targets: usePermalinkTargets(),
    // In a grid of its own height, its scroll padding says so instead.
    covered: maxHeight === undefined ? HEAD_HEIGHT : 0,
    wholeUpTo: Math.floor(WHOLE_CELLS / Math.max(1, columns.length)),
    drawNow: flushSync,
  });

  // The focus moves to a cell once it's drawn, which may take the row, the column, or both.
  const land = useCallback(() => {
    const going = goingTo.current;
    const cell =
      going &&
      root.current?.querySelector<HTMLElement>(
        `[data-row="${CSS.escape(going.key)}"] > [data-column="${CSS.escape(going.column)}"]`,
      );
    if (cell) {
      goingTo.current = null;
      cell.focus({ preventScroll: true });
    }
  }, []);
  useLayoutEffect(land);
  const goTo = useCallback(
    (key: string, column: string): boolean => {
      goingTo.current = { key, column };
      setActive({ key, column });
      const found = list.scrollTo(key);
      reveal(column);
      land();
      return found;
    },
    [list, reveal, land],
  );
  useImperativeHandle(
    ref,
    () => ({ scrollTo: (key, align) => list.scrollTo(key, align), focus: goTo }),
    [list, goTo],
  );

  const onFocus = (event: FocusEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) {
      const key = active !== null && list.has(active.key) ? active.key : list.firstKey();
      const column = active?.column ?? columns[0]?.id;
      if (key !== null && column !== undefined) {
        goTo(key, column);
      }
      return;
    }
    setInside(true);
    const cell = event.target.closest("[data-column]");
    const key = cell?.parentElement?.getAttribute("data-row");
    const column = cell?.getAttribute("data-column");
    if (key && column && (key !== active?.key || column !== active.column)) {
      setActive({ key, column });
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const cell = isElement(event.target)
      ? event.target.closest<HTMLElement>("[data-column]")
      : null;
    const at = Number(cell?.parentElement?.getAttribute("aria-rowindex")) - 2;
    const column = columns.findIndex((each) => each.id === cell?.getAttribute("data-column"));
    if (cell === null || at < 0 || column < 0) {
      return;
    }
    if (event.target !== cell) {
      // Inside a cell the keys are its controls', until Escape.
      if (event.key === "Escape") {
        cell.focus();
        event.preventDefault();
      }
      return;
    }
    if (event.key === "Enter" || event.key === "F2") {
      const control = cell.querySelector<HTMLElement>(
        "a[href], button, input, select, textarea, [tabindex]",
      );
      if (control) {
        control.focus();
        event.preventDefault();
      }
      return;
    }
    const page = Math.max(1, Math.floor((root.current?.clientHeight ?? 0) / cell.offsetHeight) - 2);
    const next = gridKeyMove(
      event,
      { row: at, column },
      { rows: rows.length, columns: columns.length, page: maxHeight === undefined ? 10 : page },
    );
    const row = next === null ? undefined : rows.at(next.row);
    const to = next === null ? undefined : columns[next.column];
    if (row !== undefined && to !== undefined) {
      event.preventDefault();
      goTo(rowKey(row), to.id);
    }
  };

  const { rowHeight, typicalHeight } = content;
  const waitingRow = useCallback(
    (index: number) => (
      <GridRow
        id={null}
        index={index}
        across={across}
        height={
          typeof rowHeight === "function"
            ? rowHeight(undefined, index)
            : (rowHeight ?? typicalHeight)
        }
      >
        {() => <PlaceholderText width="70%" />}
      </GridRow>
    ),
    [across, rowHeight, typicalHeight],
  );
  const failure = useCallback(
    (retry: () => void) => (
      <div role="row" className={classes.row}>
        <div role="gridcell" className={classes.end}>
          <ListFailure what="row" onRetry={retry} />
        </div>
      </div>
    ),
    [],
  );
  const drawRow = useCallback(
    (row: Row, index: number) => (
      <GridRow id={rowKey(row)} index={index} across={across}>
        {(column) => children(row, column)}
      </GridRow>
    ),
    [rowKey, across, children],
  );
  const draw = (part: ListPart): ReactNode => {
    if (part.kind === "gap") {
      return space(part);
    }
    if (part.kind === "group") {
      const group = groups?.[part.group];
      return group === undefined ? null : (
        <GridGroup
          key={group.id}
          nodes={list.nodes}
          index={part.group}
          columns={columns.length}
          heading={groupHeading?.(group)}
        >
          {part.parts.map(draw)}
        </GridGroup>
      );
    }
    const id = rowId({ rows, rowKey }, part.row);
    return (
      <LongRow
        key={id}
        list={list}
        id={id}
        row={rows.at(part.row)}
        index={part.row}
        position={undefined}
        total={undefined}
        placeholder={waitingRow}
        failure={failure}
      >
        {drawRow}
      </LongRow>
    );
  };
  const space = (gap: ListGap) => (
    <ListGapSpace
      key={gap.key}
      id={gap.key}
      nodes={list.nodes}
      height={gapHeight(gap.key)}
      as="div"
      className={classes.gap}
    />
  );
  const style: GridVars = {
    "--long-grid-width": `${width}px`,
    "--long-grid-head": `${HEAD_HEIGHT}px`,
  };
  const head = (
    <div role="row" aria-rowindex={1} className={classes.head}>
      {across.map((part, at) => (
        <GridCell
          key={partKey(part)}
          part={part}
          next={across[at + 1]}
          before={across[at - 1]}
          heads
        >
          {heading}
        </GridCell>
      ))}
    </div>
  );
  const more = (end: ListEnd) =>
    failed[end] ? (
      <div role="row">
        <div role="gridcell" className={classes.end}>
          <ListFailure what="page" onRetry={() => list.retry(end)} />
        </div>
      </div>
    ) : (
      <Placeholder>
        {Array.from({ length: WAITING_ROWS }, (_, index) => (
          <Fragment key={index}>{waitingRow(index)}</Fragment>
        ))}
      </Placeholder>
    );
  const body = (
    <div ref={list.nodes.containerRef} role="presentation">
      {loadBefore && more("before")}
      {parts.map(draw)}
      {loadAfter && more("after")}
    </div>
  );
  const aria = {
    role: "grid",
    "aria-label": label,
    // The headings are a row too.
    "aria-rowcount": loadBefore || loadAfter ? -1 : rows.length + 1,
    "aria-colcount": columns.length,
    // Tab comes to the grid, which hands the focus to a cell; from a cell it leaves the grid.
    tabIndex: inside ? -1 : 0,
    onKeyDown,
    onFocus,
    onBlur: (event: FocusEvent<HTMLElement>) => {
      setInside(event.currentTarget.contains(event.relatedTarget));
    },
  };
  return maxHeight === undefined ? (
    <div {...aria} className={`${classes.grid} ${classes.page}`} style={style}>
      <div className={classes.strip} role="presentation">
        {head}
      </div>
      <div ref={root} className={classes.sideways} role="presentation">
        {body}
      </div>
    </div>
  ) : (
    <div {...aria} ref={root} data-pane="" className={classes.grid} style={{ ...style, maxHeight }}>
      {head}
      {body}
    </div>
  );
}

/** A group's rows under its heading, which stays under the grid's own while they're on screen. */
function GridGroup({
  nodes,
  index,
  columns,
  heading,
  children,
}: {
  nodes: LongListNodes;
  index: number;
  columns: number;
  heading: ReactNode;
  children: ReactNode;
}) {
  const ref = useCallback(
    (element: HTMLElement | null) => {
      nodes.group(index, element);
    },
    [nodes, index],
  );
  return (
    <div ref={ref} role="rowgroup">
      <div role="row" className={classes.groupHeading}>
        <div role="gridcell" aria-colspan={columns}>
          {heading}
        </div>
      </div>
      {children}
    </div>
  );
}
