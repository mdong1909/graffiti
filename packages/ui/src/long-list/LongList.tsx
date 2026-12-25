import { rowId, useLongList } from "@graffiti/client/long-list/index.ts";
import type {
  ListEnd,
  LongListBehavior,
  LongListContent,
  LongListHandle,
  LongListNodes,
} from "@graffiti/client/long-list/index.ts";
import type {
  ListGap,
  ListGroup,
  ListPart,
  LongListRows,
} from "@graffiti/shared/long-list/index.ts";
import { Fragment, useCallback, useId } from "react";
import type { ReactNode, Ref } from "react";
import { flushSync } from "react-dom";

import { Placeholder, usePlaceholder } from "../loading/Placeholder.tsx";
import { usePermalinkTargets } from "../permalink.ts";
import { PlaceholderRow, RowList } from "../RowList.tsx";
import type { RowListPlaceholder } from "../RowList.tsx";
import { ListFailure } from "./ListFailure.tsx";
import { ListGapSpace } from "./ListGapSpace.tsx";
import { LongRow } from "./LongRow.tsx";

import classes from "./LongList.module.css";

const NO_ROWS: ReadonlyArray<never> = [];
const NO_LOOK: Omit<RowListPlaceholder, "rows"> = {};
/**
 * The most rows a list draws whole, so the browser's own find reaches them all. 500 `ListRow`s hold
 * about 50 MB and restyle within a frame; 1,000 don't.
 */
const WHOLE_ROWS = 500;
/** How many placeholder rows stand for the next page. */
const WAITING_ROWS = 3;

/** How tall a long list's rows are: about, or exactly. */
export type LongRowSize<Row> =
  | {
      /** About how tall a row is, in pixels: rows are measured as they're drawn. */
      typicalHeight: number;
      rowHeight?: undefined;
    }
  | {
      /** Exactly how tall each row is, when that's known. Nothing is measured then. */
      rowHeight: NonNullable<LongListContent<Row>["rowHeight"]>;
      typicalHeight?: undefined;
    };

export type { LongListHandle } from "@graffiti/client/long-list/index.ts";

export type LongListProps<Row> = LongListBehavior &
  LongRowSize<Row> & {
    /** What it's a list of, for screen readers. It also tells this list from others on its page. */
    label: string;
    /**
     * An array, or anything with a `length` that gives the row `at` an index, and `undefined` for
     * one it doesn't have yet. `undefined` is not known yet, inside a `Placeholder`.
     */
    rows: LongListRows<Row> | undefined;
    rowKey: (row: Row) => string;
    /** Draws a row: a `ListRow`, or an `<li>` of its own that spreads `useRowPlace()`. */
    children: (row: Row, index: number) => ReactNode;
    /**
     * `"grid"` for rows of cells the arrow keys move between, such as a picker's: the list is then
     * plain elements with a `role="grid"`, and each row draws its own `role="row"`.
     */
    role?: "list" | "grid" | undefined;
    /** Draws the list as a card of its own, as `RowList` does; with `groups`, a card for each. */
    bordered?: boolean | undefined;
    /** `false` for plain lines without hairlines between them, as `RowList` takes it. */
    divided?: boolean | undefined;
    /** How many rows it usually shows, and what they hold, as `RowList` takes it. */
    placeholder?: number | RowListPlaceholder | undefined;
    /**
     * Runs of rows under headings that stay on screen while their rows do. Keep its identity
     * stable. A group with 0 `rows` shows only its heading: how a closed one is drawn.
     */
    groups?: ReadonlyArray<ListGroup> | undefined;
    groupHeading?: ((group: ListGroup) => ReactNode) | undefined;
    /** A row as text, to copy a selection that runs over rows that aren't drawn. */
    rowText?: ((row: Row) => string) | undefined;
    ref?: Ref<LongListHandle> | undefined;
  };

/**
 * A list of any length, which draws only the rows near the screen. It looks like a `RowList`, takes
 * the same rows, and scrolls with whatever it's in: the page, a `PaneScroll`, a box with a height.
 * Use it past about 200 rows, or when nobody knows how many there are; under that, a `RowList`
 * costs less to understand and the browser does the rest.
 *
 * Rows can be any height. What you're reading never moves, whether rows around it are measured,
 * loaded at either end, removed, or open to show more. A row keeps its state while it's drawn and
 * loses it once it's far away, so what someone opened or typed belongs to the page, or the row
 * says to keep it with `useKeepRow`.
 *
 * When `rowKey` is the ID of the row's permalink, an address that names a row goes to it, drawn or
 * not. Going back to the page returns to the row at the top of the screen.
 */
export function LongList<Row>(props: LongListProps<Row>) {
  const { rows, bordered, divided, placeholder, label } = props;
  const placeholding = usePlaceholder();
  if (rows === undefined) {
    return placeholding ? (
      <RowList bordered={bordered} divided={divided} placeholder={placeholder} aria-label={label} />
    ) : null;
  }
  return <DrawnList {...props} rows={rows} />;
}

function DrawnList<Row>({
  label,
  rows = NO_ROWS,
  children,
  bordered,
  divided,
  role = "list",
  placeholder = 10,
  groupHeading,
  ref,
  ...content
}: LongListProps<Row>) {
  const { groups, loadBefore, loadAfter } = content;
  const grid = role === "grid";
  const { list, layout, parts, gapHeight, failed } = useLongList<Row>({
    ...content,
    // A picker opens at its top each time.
    name: grid ? null : label,
    rows,
    targets: usePermalinkTargets(),
    handle: ref,
    drawNow: flushSync,
    // A picker's rows each hold many cells, and its own search finds them.
    wholeUpTo: grid ? 0 : WHOLE_ROWS,
  });
  const look = typeof placeholder === "number" ? NO_LOOK : placeholder;
  const failure = useCallback(
    (retry: () => void) => (
      <li className={classes.end}>
        <ListFailure what="row" onRetry={retry} />
      </li>
    ),
    [],
  );
  const { mark, summary, time, row: ownRow } = look;
  const waitingRow = useCallback(
    (index: number) => (
      <PlaceholderRow index={index} mark={mark} summary={summary} time={time} row={ownRow} />
    ),
    [mark, summary, time, ownRow],
  );
  const space = (gap: ListGap, as: "li" | "div") => (
    <ListGapSpace
      key={gap.key}
      id={gap.key}
      nodes={list.nodes}
      height={gapHeight(gap.key)}
      as={as}
      className={
        gap.to.at === "row-start" && gap.to.row === 0
          ? `${classes.gap} ${classes.top}`
          : classes.gap
      }
    />
  );
  const draw = (part: ListPart, first: number, count: number): ReactNode => {
    if (part.kind === "gap") {
      return space(part, grid ? "div" : "li");
    }
    if (part.kind === "group") {
      return null;
    }
    const { row: index } = part;
    const id = rowId({ rows, rowKey: content.rowKey }, index);
    return (
      <LongRow
        key={id}
        list={list}
        id={id}
        row={rows.at(index)}
        index={index}
        // With history above that isn't loaded, nobody knows how far down a row is.
        position={loadBefore ? undefined : index - first + 1}
        total={loadBefore || loadAfter ? -1 : count}
        grid={grid}
        placeholder={waitingRow}
        failure={failure}
      >
        {children}
      </LongRow>
    );
  };
  const end = (at: ListEnd, more: boolean) =>
    more ? (
      failed[at] ? (
        <li className={classes.end}>
          <ListFailure what="page" onRetry={() => list.retry(at)} />
        </li>
      ) : (
        <Placeholder>
          {Array.from({ length: WAITING_ROWS }, (_, index) => (
            <Fragment key={index}>{waitingRow(index)}</Fragment>
          ))}
        </Placeholder>
      )
    ) : null;
  if (grid) {
    return (
      <div
        ref={list.nodes.containerRef}
        role="grid"
        aria-label={label}
        aria-rowcount={loadBefore || loadAfter ? -1 : rows.length}
        className={classes.list}
      >
        {parts.map((part) => draw(part, 0, rows.length))}
      </div>
    );
  }
  if (groups === undefined || groups.length === 0) {
    return (
      <RowList
        ref={list.nodes.containerRef}
        aria-label={label}
        bordered={bordered}
        divided={divided}
        className={classes.list}
      >
        {end("before", Boolean(loadBefore))}
        {parts.map((part) => draw(part, 0, rows.length))}
        {end("after", Boolean(loadAfter))}
      </RowList>
    );
  }
  return (
    <div
      ref={list.nodes.containerRef}
      className={classes.list}
      data-cards={bordered ? "" : undefined}
      role="group"
      aria-label={label}
    >
      {loadBefore && (
        <RowList bordered={bordered} divided={divided}>
          {end("before", true)}
        </RowList>
      )}
      {parts.map((part) => {
        if (part.kind !== "group") {
          return part.kind === "gap" ? space(part, "div") : null;
        }
        const group = groups[part.group];
        return group === undefined ? null : (
          <ListGroupSection
            key={group.id}
            nodes={list.nodes}
            index={part.group}
            heading={groupHeading?.(group)}
          >
            {(heading) =>
              part.parts.length > 0 && (
                <RowList bordered={bordered} divided={divided} aria-labelledby={heading}>
                  {part.parts.map((inside) =>
                    draw(inside, layout.firstRow(part.group), group.rows),
                  )}
                </RowList>
              )
            }
          </ListGroupSection>
        );
      })}
      {loadAfter && (
        <RowList bordered={bordered} divided={divided}>
          {end("after", true)}
        </RowList>
      )}
    </div>
  );
}

function ListGroupSection({
  nodes,
  index,
  heading,
  children,
}: {
  nodes: LongListNodes;
  index: number;
  heading: ReactNode;
  children: (heading: string) => ReactNode;
}) {
  const id = useId();
  const ref = useCallback(
    (element: HTMLElement | null) => {
      nodes.group(index, element);
    },
    [nodes, index],
  );
  return (
    <section ref={ref} aria-labelledby={id}>
      <div id={id} className={classes.heading}>
        {heading}
      </div>
      {children(id)}
    </section>
  );
}
