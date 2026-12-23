import { randomReference, reportBoundaryError } from "@graffiti/client/errors/reference.ts";
import type { LongListNodes } from "@graffiti/client/long-list/index.ts";
import { LongListRowContext } from "@graffiti/client/long-list/keepRow.ts";
import type { LongListRow } from "@graffiti/client/long-list/keepRow.ts";
import { Component, Fragment, memo, Suspense, useMemo } from "react";
import type { ReactNode } from "react";

import { Placeholder } from "../loading/Placeholder.tsx";
import { RowPlaceContext } from "../rowPlace.ts";
import type { RowPlace } from "../rowPlace.ts";

/** What a row needs of its list, whatever the list's rows are. */
interface LongRowList {
  readonly nodes: LongListNodes;
  keep(key: string): () => void;
  isDoneWith(target: string): boolean;
}

interface LongRowProps<Row> {
  list: LongRowList;
  /** What the row is known by on the page (`rowId`). */
  id: string;
  /** Undefined while it isn't loaded, when it's drawn as its placeholder. */
  row: Row | undefined;
  index: number;
  /** Where it is among the rows a screen reader counts, and how many those are. */
  position: number | undefined;
  total: number | undefined;
  /** Whether it's a grid's row, which counts by its index. */
  grid?: boolean | undefined;
  /** What stands in for it while it waits. */
  placeholder: (index: number) => ReactNode;
  /** What it shows when it fails, given a way to try again. */
  failure: (retry: () => void) => ReactNode;
  // A method, so the memoized row below takes any list's rows.
  children(this: void, row: Row, index: number): ReactNode;
}

/**
 * One drawn row of a long list. It waits and fails by itself: its placeholder stands in while its
 * own data loads, and a row that throws is one line saying so, with its neighbors as they were.
 */
function LongRowBase<Row>({
  list,
  id,
  row,
  index,
  position,
  total,
  grid = false,
  placeholder,
  failure,
  children,
}: LongRowProps<Row>) {
  const place = useMemo(
    (): RowPlace =>
      grid ? { "aria-rowindex": index + 1 } : { "aria-posinset": position, "aria-setsize": total },
    [grid, index, position, total],
  );
  const around = useMemo(
    (): LongListRow => ({
      key: id,
      keep: () => list.keep(id),
      isDoneWith: (target) => list.isDoneWith(target),
    }),
    [list, id],
  );
  const waiting = <Placeholder>{placeholder(index)}</Placeholder>;
  return (
    <Fragment ref={list.nodes.rowRef(id)}>
      <RowPlaceContext value={place}>
        <LongListRowContext value={around}>
          {row === undefined ? (
            waiting
          ) : (
            <RowErrorBoundary failure={failure}>
              <Suspense fallback={waiting}>
                <RowContent row={row} index={index}>
                  {children}
                </RowContent>
              </Suspense>
            </RowErrorBoundary>
          )}
        </LongListRowContext>
      </RowPlaceContext>
    </Fragment>
  );
}

/** Draws the row inside its boundaries, so what `children` itself throws or waits on stays in it. */
function RowContent<Row>({
  row,
  index,
  children,
}: {
  row: Row;
  index: number;
  children: (row: Row, index: number) => ReactNode;
}) {
  return children(row, index);
}

export const LongRow: <Row>(props: LongRowProps<Row>) => ReactNode = memo(LongRowBase);

interface RowErrorState {
  failed: boolean;
}

class RowErrorBoundary extends Component<
  { failure: (retry: () => void) => ReactNode; children: ReactNode },
  RowErrorState
> {
  override state: RowErrorState = { failed: false };

  static getDerivedStateFromError(): RowErrorState {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    reportBoundaryError(
      error,
      randomReference((bytes) => crypto.getRandomValues(bytes)),
      { kind: "part", name: "LongListRow" },
    );
  }

  override render() {
    return this.state.failed
      ? this.props.failure(() => this.setState({ failed: false }))
      : this.props.children;
  }
}
