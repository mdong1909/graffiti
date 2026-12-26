import "@graffiti/ui/theme/chart-colors.css";
/** How much of a line the tests ran: all of it, some of its branches, or none. */
export type CoverageState = "covered" | "partial" | "missed";

/** A line the coverage report measured; lines it leaves out aren't code (blank lines, comments, types). */
export interface CoverageLine {
  /** Its number in the file, from 1. */
  readonly line: number;
  readonly state: CoverageState;
  /** How many times the tests ran it. */
  readonly hits: number;
  /** For a line with branches, how many of them ran. */
  readonly branches?: { readonly covered: number; readonly total: number } | undefined;
}

/** A file's coverage added up. */
export interface CoverageTotals {
  readonly covered: number;
  readonly partial: number;
  readonly missed: number;
  /** Lines that are code: covered, partly covered, or missed. */
  readonly relevant: number;
  /** Covered lines over relevant ones, from 0 to 1; a partly covered line counts as not covered, as most tools count it. */
  readonly share: number;
  /** Branches run over branches, when any line has them. */
  readonly branches: { readonly covered: number; readonly total: number } | null;
}

/** Adds a file's lines up. A file with no code counts as fully covered. */
export function coverageTotals(lines: ReadonlyArray<CoverageLine>): CoverageTotals {
  let covered = 0;
  let partial = 0;
  let missed = 0;
  let branchesRun = 0;
  let branches = 0;
  for (const each of lines) {
    if (each.state === "covered") {
      covered += 1;
    } else if (each.state === "partial") {
      partial += 1;
    } else {
      missed += 1;
    }
    branchesRun += each.branches?.covered ?? 0;
    branches += each.branches?.total ?? 0;
  }
  const relevant = covered + partial + missed;
  return {
    covered,
    partial,
    missed,
    relevant,
    share: relevant > 0 ? covered / relevant : 1,
    branches: branches > 0 ? { covered: branchesRun, total: branches } : null,
  };
}

/** A run of lines the strip draws as one: its first and last line, and the worst state in it. */
export interface CoverageRun {
  /** Its first line, as a string: the strip's id for it, which `selected` takes. */
  readonly id: string;
  readonly from: number;
  readonly to: number;
  /** Missed if any line in it is, then partly, then covered; null when none is code. */
  readonly state: CoverageState | null;
  readonly missed: number;
  readonly partial: number;
  readonly covered: number;
}

/** A run while lines are counted into it. */
interface CoverageRunDraft {
  id: string;
  from: number;
  to: number;
  state: CoverageState | null;
  missed: number;
  partial: number;
  covered: number;
}

const WORST = { covered: 1, partial: 2, missed: 3 } as const;

/**
 * A file's `lineCount` lines in `buckets` runs of equal length (or one a line, when it's shorter),
 * each as bad as the worst line in it, so a missed line shows however long the file.
 */
export function coverageRuns(
  lines: ReadonlyArray<CoverageLine>,
  lineCount: number,
  buckets: number,
): Array<CoverageRun> {
  const count = Math.max(1, Math.min(lineCount, Math.floor(buckets)));
  const size = Math.max(1, lineCount) / count;
  const runs = Array.from({ length: count }, (_, index): CoverageRunDraft => ({
    id: `${Math.floor(index * size) + 1}`,
    from: Math.floor(index * size) + 1,
    to: Math.max(Math.floor(index * size) + 1, Math.floor((index + 1) * size)),
    state: null,
    missed: 0,
    partial: 0,
    covered: 0,
  }));
  for (const each of lines) {
    const run = runs[Math.min(count - 1, Math.floor((each.line - 1) / size))];
    if (!run) {
      continue;
    }
    run[each.state] += 1;
    if (!run.state || WORST[each.state] > WORST[run.state]) {
      run.state = each.state;
    }
  }
  return runs;
}

/** Line numbers as people write them: "4", or "4–9" for a range. */
export function lineNumbers(from: number, to: number): string {
  return from === to ? `${from}` : `${from}–${to}`;
}

/** Neighboring runs in the same state as one, so a strip draws long stretches without seams. */
export function joinRuns(runs: ReadonlyArray<CoverageRun>): Array<CoverageRun> {
  const joined: Array<CoverageRunDraft> = [];
  for (const run of runs) {
    const last = joined.at(-1);
    if (last && last.state === run.state) {
      last.to = run.to;
      last.missed += run.missed;
      last.partial += run.partial;
      last.covered += run.covered;
    } else {
      joined.push({ ...run });
    }
  }
  return joined;
}

/** Consecutive lines in one state that isn't covered. */
export interface CoverageGap {
  from: number;
  to: number;
  state: CoverageState;
}

/** Runs of consecutive lines not fully covered, for screen readers and Copy: "12–14", "40". */
export function uncoveredRanges(lines: ReadonlyArray<CoverageLine>): Array<CoverageGap> {
  const ranges: Array<CoverageGap> = [];
  const sorted = [...lines].sort((a, b) => a.line - b.line);
  for (const each of sorted) {
    if (each.state === "covered") {
      continue;
    }
    const last = ranges.at(-1);
    if (last && last.to === each.line - 1 && last.state === each.state) {
      last.to = each.line;
    } else {
      ranges.push({ from: each.line, to: each.line, state: each.state });
    }
  }
  return ranges;
}

/** A run's first line not fully covered, or its first line when every line in it is: where a click on it goes. */
export function firstUncoveredLine(lines: ReadonlyArray<CoverageLine>, run: CoverageRun): number {
  const gap = uncoveredRanges(lines).find((each) => each.to >= run.from && each.from <= run.to);
  return gap ? Math.max(gap.from, run.from) : run.from;
}

/** The next line after `from` (or before it, going back) that isn't fully covered, wrapping round; null when every line is. */
export function nextUncovered(
  lines: ReadonlyArray<CoverageLine>,
  from: number,
  direction: 1 | -1,
): number | null {
  const gaps = lines
    .flatMap((each) => (each.state === "covered" ? [] : [each.line]))
    .sort((a, b) => a - b);
  if (gaps.length === 0) {
    return null;
  }
  return direction === 1
    ? (gaps.find((line) => line > from) ?? gaps[0] ?? null)
    : (gaps.findLast((line) => line < from) ?? gaps.at(-1) ?? null);
}

/**
 * How much of a state's paint mixes into a line's number and its code, at rest, under the pointer,
 * and selected: each step stronger in the same hue, so hovering or selecting a line adds to its
 * coverage color and never replaces it.
 */
const MIX = {
  covered: { number: [26, 38, 60], line: [0, 6, 16] },
  partial: { number: [40, 52, 72], line: [12, 20, 30] },
  missed: { number: [40, 52, 72], line: [12, 20, 30] },
} as const;

/** The chart token each state paints with. */
export const COVERAGE_TOKENS = { covered: "ok", partial: "slow", missed: "failing" } as const;

/** Where a line's number sits, matching `CODE_CSS`'s own selector for numbers so these win. */
const NUMBER = "[data-file]:not([data-disable-line-numbers]) [data-column-number=";

/**
 * CSS for inside Pierre's code view: each measured line's number tinted by its state, and lines
 * the tests missed or only partly ran washed behind their code. Hovering a line strengthens both
 * in its own hue, and selecting it strengthens them more and outlines it, in place of Pierre's
 * gray selection, so a selected missed line stays red. Unmeasured lines keep Pierre's own.
 */
export function coverageCss(lines: ReadonlyArray<CoverageLine>): string {
  const byState: Record<CoverageState, Array<number>> = { covered: [], partial: [], missed: [] };
  for (const each of lines) {
    byState[each.state].push(each.line);
  }
  return (["covered", "partial", "missed"] as const)
    .flatMap((state) => {
      const measured = byState[state];
      if (measured.length === 0) {
        return [];
      }
      const paint = `var(--graffiti-chart-${COVERAGE_TOKENS[state]})`;
      const [numberRest, numberHover, numberPicked] = MIX[state].number;
      const [lineRest, lineHover, linePicked] = MIX[state].line;
      const all = (selector: (line: number) => string) => measured.map(selector).join(",\n");
      const number = (mix: number) =>
        `background: color-mix(in srgb, ${paint} ${mix}%, var(--graffiti-code-header-bg)); color: var(--mantine-color-text);`;
      const wash = (mix: number) =>
        `background: color-mix(in srgb, ${paint} ${mix}%, transparent);`;
      return [
        // Later rules of the same weight win: hovered over at rest, selected over both.
        `${all((line) => `${NUMBER}"${line}"]:not([data-selected-line])`)} { ${number(numberRest)} }`,
        `${all((line) => `${NUMBER}"${line}"][data-hovered]`)} { ${number(numberHover)} }`,
        `${all((line) => `${NUMBER}"${line}"][data-selected-line]`)} { ${number(numberPicked)} }`,
        ...(lineRest > 0
          ? [`${all((line) => `[data-line="${line}"]`)} { ${wash(lineRest)} }`]
          : []),
        `${all((line) => `[data-line="${line}"][data-hovered]`)} { ${wash(lineHover)} }`,
        `${all((line) => `[data-line="${line}"][data-selected-line]`)} { ${wash(linePicked)} box-shadow: inset 0 1px ${paint}, inset 0 -1px ${paint}; }`,
      ];
    })
    .join("\n");
}
