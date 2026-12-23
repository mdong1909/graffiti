/*
 * Plain logic behind `CodeLines` and `CodeMatches`: lines of a file shown on their own, out of
 * the file, with the parts a search matched marked.
 */

/** One line of a file, numbered as in the file, with marks as UTF-16 offsets into `text`. */
export interface CodeLine {
  number: number;
  text: string;
  marks?: ReadonlyArray<{ start: number; end: number }> | undefined;
}

/** A run of text the highlighter colored, with its light and dark colors. */
export interface CodeToken {
  content: string;
  light?: string | undefined;
  dark?: string | undefined;
}

/** A piece of a line drawn one way: one color, inside a mark or not. */
export interface CodeSegment {
  text: string;
  light?: string | undefined;
  dark?: string | undefined;
  mark: boolean;
}

/**
 * Cuts a line into pieces at every token's and every mark's edge, so each piece has one color
 * and is wholly inside a mark or wholly outside. Without tokens (the highlighter isn't ready, or
 * doesn't know the language) the line is one plain token.
 */
export function lineSegments(
  text: string,
  tokens: ReadonlyArray<CodeToken> | null,
  marks: ReadonlyArray<{ start: number; end: number }> = [],
): Array<CodeSegment> {
  const runs: ReadonlyArray<CodeToken> =
    tokens && tokens.map((token) => token.content).join("") === text ? tokens : [{ content: text }];
  const edges = new Set<number>([0, text.length]);
  for (const mark of marks) {
    edges.add(Math.max(0, Math.min(text.length, mark.start)));
    edges.add(Math.max(0, Math.min(text.length, mark.end)));
  }
  let offset = 0;
  const starts = runs.map((run) => {
    const start = offset;
    offset += run.content.length;
    edges.add(start);
    return start;
  });
  const sorted = [...edges].sort((a, b) => a - b);
  const segments: Array<CodeSegment> = [];
  let run = 0;
  for (let index = 0; index < sorted.length - 1; index++) {
    const from = sorted[index] ?? 0;
    const to = sorted[index + 1] ?? 0;
    if (to <= from) {
      continue;
    }
    while (run < runs.length - 1 && (starts[run + 1] ?? Infinity) <= from) {
      run++;
    }
    const token = runs[run];
    segments.push({
      text: text.slice(from, to),
      light: token?.light,
      dark: token?.dark,
      mark: marks.some((mark) => mark.start <= from && to <= mark.end),
    });
  }
  return segments;
}

/** The pieces of `segments` between `from` and `to` in the line's text, cut where needed. */
export function sliceSegments(
  segments: ReadonlyArray<CodeSegment>,
  from: number,
  to: number,
): Array<CodeSegment> {
  const sliced: Array<CodeSegment> = [];
  let offset = 0;
  for (const segment of segments) {
    const start = offset;
    offset += segment.text.length;
    const a = Math.max(from, start);
    const b = Math.min(to, offset);
    if (b > a) {
      sliced.push({ ...segment, text: segment.text.slice(a - start, b - start) });
    }
  }
  return sliced;
}

/** Characters kept before a line's first match when a short row has to cut its start. */
const LEAD = 40;

/** The part of a line a one-line row shows (`glimpse`). */
export interface Glimpse {
  from: number;
  to: number;
  cutStart: boolean;
  cutEnd: boolean;
}

/**
 * Where a one-line glimpse of a line starts and ends: after its indentation, or a little before
 * its first match when that's far in, so the match is in view however narrow the row, and no
 * further than `width` characters on. `cutStart` says whether text before `from` was left out,
 * other than indentation, and `cutEnd` whether text after `to` was, so the row can show it.
 */
export function glimpse(line: CodeLine, width: number): Glimpse {
  const indent = line.text.length - line.text.trimStart().length;
  const firstMark = line.marks?.[0]?.start ?? indent;
  const from = Math.max(indent, firstMark - LEAD);
  const to = Math.min(line.text.length, from + width);
  return { from, to, cutStart: from > indent, cutEnd: to < line.text.length };
}

/** Lines too long to be code people read (minified files) are cut here. */
export const MAX_LINE_LENGTH = 1000;
