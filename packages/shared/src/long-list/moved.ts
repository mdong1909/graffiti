/** The rows of a list: an array, or anything that gives the row at an index and `undefined` for one it doesn't have yet. */
export interface LongListRows<Row> {
  readonly length: number;
  at(index: number): Row | undefined;
}

/** A row that was on the page, or beside it: where it was in the old list, and the key it's known by. */
export interface SeenRow {
  readonly index: number;
  readonly key: string;
}

/** Where a row went as its list's rows changed: its index before, and now. */
export interface RowMove {
  readonly from: number;
  readonly to: number;
}

/**
 * The rows that stayed when a list's rows changed: those still in the order they were, however many
 * others came or went among them. Any of them is right to hold in place. None did when nothing
 * that was seen is left, or when the list has a new order and should open at its top.
 *
 * Give it a few rows past those on screen as well: a row that jumped to the top is out of order
 * only beside the ones that were above it.
 */
export function rowsStayed(
  seen: ReadonlyArray<SeenRow>,
  find: (row: SeenRow) => number,
): ReadonlyArray<RowMove> {
  const moves = seen.flatMap((row): Array<RowMove> => {
    const to = find(row);
    return to < 0 ? [] : [{ from: row.index, to }];
  });
  const inOrder = longestInOrder(moves);
  return inOrder.length * 3 < moves.length * 2 ? [] : inOrder;
}

/** The most of `moves` whose rows are still in the order they were. */
function longestInOrder(moves: ReadonlyArray<RowMove>): ReadonlyArray<RowMove> {
  interface Run {
    readonly last: RowMove;
    readonly before: Run | undefined;
  }
  // For each length, the run of that many that ends earliest in the new list.
  const runs: Array<Run> = [];
  for (const move of moves) {
    const longer = runs.findLastIndex(({ last }) => last.to < move.to) + 1;
    runs[longer] = { last: move, before: runs[longer - 1] };
  }
  const kept: Array<RowMove> = [];
  for (let run = runs.at(-1); run !== undefined; run = run.before) {
    kept.push(run.last);
  }
  return kept.toReversed();
}

/**
 * Finds a row's index by its key, looking first where it was and where rows added above would have
 * put it, then through every row. The full search reads each key once, however many rows are
 * looked for.
 */
export function rowFinder<Row>(
  rows: LongListRows<Row>,
  keyAt: (index: number) => string | null,
  oldLength: number,
): (row: SeenRow) => number {
  let all: Map<string, number> | null = null;
  let near = 0;
  return ({ index, key }) => {
    for (const guess of [index + near, index, index + rows.length - oldLength]) {
      if (guess >= 0 && guess < rows.length && keyAt(guess) === key) {
        near = guess - index;
        return guess;
      }
    }
    if (all === null) {
      all = new Map();
      for (let at = 0; at < rows.length; at += 1) {
        const found = keyAt(at);
        if (found !== null) {
          all.set(found, at);
        }
      }
    }
    return all.get(key) ?? -1;
  };
}
