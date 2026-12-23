import type { SelectedLineRange } from "@pierre/diffs";

/**
 * Selected lines in the address's hash, by block, so a link opens with them highlighted:
 *
 *   #L12              line 12 of the page's main code (a page that is one file)
 *   #L12-20,31        lines 12 to 20, and 31
 *   #oncall.ts:L3-5   lines 3 to 5 of the block named oncall.ts (its file name, a fence's title,
 *                     or `code-N` for the Nth untitled fence)
 *   #a.ts:L3;b.ts:L9  selections in two blocks
 *   #github.ts:+82,-82  a diff: + for the new side, - for the old; a sign carries to later items
 *   #github.ts:-10-+12  a diff range from old line 10 to new line 12, across both sides
 *
 * Like GitHub's `#L12-L20`, with more than one range, more than one block, and diff sides. The
 * `L` on later items is optional, and `%`, `;`, `:` and `,` are escaped in block names, since
 * they're decoded with `decodeURIComponent`.
 */
export type LineRange = {
  start: number;
  end: number;
  side?: "additions" | "deletions" | undefined;
  /** The end's side, only when it differs from `side`: a range from a deleted line to an added one. */
  endSide?: "additions" | "deletions" | undefined;
};

type Side = LineRange["side"];

const RANGE = /^(L|\+|-)?L?(\d+)(?:-(\+|-)?L?(\d+))?$/;

function sideOf(sign: string | undefined): Side {
  return sign === "+" ? "additions" : sign === "-" ? "deletions" : undefined;
}

/**
 * A range in one order whichever way it was picked: lowest line first on one side, and the
 * deleted end first across sides, as a unified diff shows them.
 */
function normalized(start: number, end: number, side: Side, endSide: Side): LineRange {
  if (endSide === undefined || endSide === side) {
    return { start: Math.min(start, end), end: Math.max(start, end), side };
  }
  return side === "additions"
    ? { start: end, end: start, side: endSide, endSide: side }
    : { start, end, side, endSide };
}

/** The selections in an address's hash, by block; "" for the page's main code. */
export function parseLineHash(hash: string): Map<string, Array<LineRange>> {
  const selections = new Map<string, Array<LineRange>>();
  // Split before decoding: a block's name may hold an escaped `;`, `:` or `,`.
  for (const part of hash.replace(/^#/, "").split(";")) {
    const colon = part.lastIndexOf(":");
    let block: string;
    try {
      block = colon === -1 ? "" : decodeURIComponent(part.slice(0, colon));
    } catch {
      continue;
    }
    const ranges: Array<LineRange> = [];
    let sign: string | undefined;
    for (const item of part.slice(colon + 1).split(",")) {
      const match = RANGE.exec(item);
      if (!match) {
        ranges.length = 0;
        break;
      }
      sign = match[1] ?? sign;
      const start = Number(match[2]);
      const end = Number(match[4] ?? match[2]);
      const side = sideOf(sign);
      // Only a diff range has an end on the other side; a sign there carries to nothing after it.
      const endSide = side ? (sideOf(match[3]) ?? side) : undefined;
      if (start > 0 && end > 0 && Number.isSafeInteger(start) && Number.isSafeInteger(end)) {
        ranges.push(normalized(start, end, side, endSide));
      }
    }
    if (ranges.length > 0) {
      selections.set(block, ranges);
    }
  }
  return selections;
}

function signOf(side: Side): string {
  return side === "additions" ? "+" : side === "deletions" ? "-" : "";
}

/** The hash for `selections`, without its `#`; empty when nothing is selected. */
export function formatLineHash(selections: ReadonlyMap<string, ReadonlyArray<LineRange>>): string {
  return [...selections]
    .flatMap(([block, ranges]) => {
      if (ranges.length === 0) {
        return [];
      }
      const items = ranges.map(({ start, end, side, endSide }) => {
        const across = endSide !== undefined && endSide !== side;
        const tail = across ? `-${signOf(endSide)}${end}` : end === start ? "" : `-${end}`;
        return `${signOf(side)}${start}${tail}`;
      });
      const spec = ranges[0]?.side ? items.join(",") : `L${items.join(",")}`;
      return [block ? `${block.replaceAll(/[%;:,]/g, encodeURIComponent)}:${spec}` : spec];
    })
    .join(";");
}

/**
 * The page's selections after someone picks `range` in `block` (null when Pierre cleared its
 * own). A plain click replaces every selection on the page; with cmd or ctrl (`adding`), the
 * range is added to the block's, or taken away when it's already there.
 */
export function nextSelections(
  current: ReadonlyMap<string, ReadonlyArray<LineRange>>,
  block: string,
  range: SelectedLineRange | null,
  adding: boolean,
): Map<string, Array<LineRange>> {
  const next = adding
    ? new Map([...current].map(([key, ranges]) => [key, [...ranges]]))
    : new Map<string, Array<LineRange>>();
  const ranges = next.get(block) ?? [];
  if (range) {
    const picked = normalized(range.start, range.end, range.side, range.endSide ?? range.side);
    const same = ranges.findIndex(
      (r) =>
        r.start === picked.start &&
        r.end === picked.end &&
        r.side === picked.side &&
        r.endSide === picked.endSide,
    );
    next.set(
      block,
      !adding
        ? [picked]
        : same === -1
          ? [...ranges, picked]
          : ranges.filter((_, index) => index !== same),
    );
  } else if (adding) {
    // Pierre clears its own range on a modifier-click inside it.
    next.set(block, ranges.slice(0, -1));
  }
  return next;
}

/**
 * `ranges` moved by `by` lines and kept to lines 1 to `lines`, for a block numbered from a line
 * other than 1: the address uses the numbers shown, Pierre counts from 1. Ranges that end up
 * outside the block are dropped.
 */
export function shiftRanges(
  ranges: ReadonlyArray<LineRange>,
  by: number,
  lines: number,
): ReadonlyArray<LineRange> {
  if (by === 0) {
    return ranges;
  }
  return ranges.flatMap((range) => {
    const start = Math.max(range.start + by, 1);
    const end = Math.min(range.end + by, lines);
    return start > end ? [] : [{ ...range, start, end }];
  });
}

/** The range Pierre draws itself: the last one picked. */
export function pierreRange(ranges: ReadonlyArray<LineRange>): SelectedLineRange | null {
  const last = ranges.at(-1);
  if (!last) {
    return null;
  }
  const { start, end, side, endSide = side } = last;
  return {
    start,
    end,
    ...(side !== undefined && { side }),
    ...(endSide !== undefined && { endSide }),
  };
}

/** The code's background mixed with the primary color, `light`% and `dark`% background. */
function mix(light: number, dark: number): string {
  return `light-dark(color-mix(in lab, var(--graffiti-code-bg) ${light}%, var(--mantine-primary-color-filled)), color-mix(in lab, var(--graffiti-code-bg) ${dark}%, var(--mantine-primary-color-filled)))`;
}

/** Lines past this in one range aren't marked by `extraSelectionCss`, to keep its CSS small. */
const MAX_MARKED_LINES = 500;

/** What tells `side`'s rows apart in a diff: a deleted row has its old number, any other its new. */
function sideSelector(side: Side): string {
  return side === "deletions"
    ? '[data-line-type="change-deletion"]'
    : side === "additions"
      ? ':not([data-line-type="change-deletion"])'
      : "";
}

/** The selector for the line `range` starts at, as Pierre draws it. */
export function firstLineSelector({ start, side }: LineRange): string {
  return `[data-line="${start}"]${sideSelector(side)}`;
}

/** Selectors for lines `start` to `end` on `side`. */
function lineSelectors(start: number, end: number, side: Side): Array<string> {
  const onSide = sideSelector(side);
  return Array.from({ length: Math.min(end - start + 1, MAX_MARKED_LINES) }, (_, index) => [
    `[data-line="${start + index}"]${onSide}`,
    `[data-column-number="${start + index}"]${onSide}`,
  ]).flat();
}

/**
 * CSS marking every selected line but the range Pierre draws itself, since Pierre selects one
 * range at a time. Its colors are the mix Pierre gives its own (its `[data-selected-line]` rules):
 * lines 82% code background in light and 75% in dark, numbers 75% and 60%.
 */
export function extraSelectionCss(ranges: ReadonlyArray<LineRange>): string {
  const selectors = ranges.slice(0, -1).flatMap(({ start, end, side, endSide }) => {
    if (endSide === undefined || endSide === side) {
      return lineSelectors(start, end, side);
    }
    // Old and new numbers aren't comparable, so a range across sides marks the deleted lines
    // from its start and the other lines up to its end, over the span the two numbers cover.
    const low = Math.min(start, end);
    const high = Math.max(start, end);
    return [...lineSelectors(start, high, side), ...lineSelectors(low, end, endSide)];
  });
  if (selectors.length === 0) {
    return "";
  }
  const numbers = selectors.filter((selector) => selector.startsWith("[data-column-number"));
  return `${selectors.join(",")} { background-color: ${mix(82, 75)} !important; }
${numbers.join(",")} { background-color: ${mix(75, 60)} !important; color: var(--diffs-selection-number-fg, var(--mantine-primary-color-filled)); }`;
}
