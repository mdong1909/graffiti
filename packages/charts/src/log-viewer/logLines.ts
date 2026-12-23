import { wallClock } from "@graffiti/shared/time/time.ts";

/** How loud a log line is. */
export type LogLevel = "debug" | "info" | "warn" | "error";

/** The levels, quietest first. */
export const LOG_LEVELS: ReadonlyArray<LogLevel> = ["debug", "info", "warn", "error"];

/** Whether a string names a level, as a toggle's value does. */
export function isLogLevel(value: string): value is LogLevel {
  return LOG_LEVELS.some((level) => level === value);
}

/** The span a line was written in, so it can open in its trace. */
export interface LogSpan {
  readonly id: string;
  readonly name: string;
}

/** One line of output. */
export interface LogLine {
  /** When it was written, in milliseconds since the epoch. */
  readonly at: number;
  readonly level: LogLevel;
  readonly text: string;
  /** What wrote it: a service, a process. */
  readonly source?: string | undefined;
  readonly span?: LogSpan | undefined;
  /** More facts for the line's detail: a request ID, a host. */
  readonly fields?: ReadonlyArray<{ readonly label: string; readonly value: string }> | undefined;
}

/**
 * Lines the viewer reads one at a time: an array, or a source that makes each line from its index
 * when it's on screen, for millions. Lines only ever arrive at the end.
 */
export interface LogLines {
  readonly length: number;
  at(index: number): LogLine | undefined;
  /** A line's level alone, for narrowing millions of lines by level without making each line. */
  readonly levelAt?: ((index: number) => LogLevel) | undefined;
}

/** A line's level, through the source's fast path when it has one. */
export function levelOf(lines: LogLines, index: number): LogLevel {
  return lines.levelAt ? lines.levelAt(index) : (lines.at(index)?.level ?? "info");
}

/** The lines a set of levels shows, as positions in that list mapped to each line's index. */
export interface ShownLines {
  readonly length: number;
  /** The index of the line at `position`. */
  at(position: number): number;
  /** The position of the line at `index`, or -1 when the levels hide it. */
  find(index: number): number;
}

/** What a narrowed list kept from reading the lines, so lines arriving later are read alone. */
export interface ShownIndex {
  readonly key: string;
  readonly upTo: number;
  readonly indices: Int32Array;
  readonly length: number;
}

/** The lines a set of levels shows, and what to keep for reading only new lines next time. */
export interface NarrowedLines {
  readonly shown: ShownLines;
  readonly index: ShownIndex | null;
}

/**
 * The lines showing `levels` (every line when empty), extending `previous` when it narrowed by the
 * same levels and only lines have arrived since, rather than reading every line again.
 */
export function shownLines(
  lines: LogLines,
  levels: ReadonlyArray<LogLevel>,
  previous: ShownIndex | null,
): NarrowedLines {
  if (levels.length === 0 || levels.length === LOG_LEVELS.length) {
    const count = lines.length;
    return {
      shown: { length: count, at: (position) => position, find: (index) => index },
      index: null,
    };
  }
  const key = [...levels].sort().join();
  const fresh = !previous || previous.key !== key || previous.upTo > lines.length;
  let indices = fresh ? new Int32Array(1024) : previous.indices;
  let length = fresh ? 0 : previous.length;
  for (let index = fresh ? 0 : previous.upTo; index < lines.length; index += 1) {
    if (levels.includes(levelOf(lines, index))) {
      if (length === indices.length) {
        const grown = new Int32Array(indices.length * 2);
        grown.set(indices);
        indices = grown;
      }
      indices[length] = index;
      length += 1;
    }
  }
  const index: ShownIndex = { key, upTo: lines.length, indices, length };
  return {
    shown: {
      length,
      at: (position) => indices[position] ?? 0,
      find: (wanted) => {
        let low = 0;
        let high = length;
        while (low < high) {
          const middle = (low + high) >> 1;
          if ((indices[middle] ?? 0) < wanted) {
            low = middle + 1;
          } else {
            high = middle;
          }
        }
        return low < length && indices[low] === wanted ? low : -1;
      },
    },
    index,
  };
}

/** How many lines to read when counting levels; past it, the counts are sampled. */
export const COUNT_SAMPLE = 50_000;

/** How many lines each level has, and whether that was counted from a sample. */
export interface LevelCounts {
  readonly counts: Record<LogLevel, number>;
  readonly sampled: boolean;
}

/** How many lines each level has, counted exactly or, past `COUNT_SAMPLE`, from an even sample. */
export function levelCounts(lines: LogLines): LevelCounts {
  const counts: Record<LogLevel, number> = { debug: 0, info: 0, warn: 0, error: 0 };
  const step = Math.max(1, Math.floor(lines.length / COUNT_SAMPLE));
  for (let index = 0; index < lines.length; index += step) {
    counts[levelOf(lines, index)] += step;
  }
  return { counts, sampled: step > 1 };
}

/** A stretch of the list with more warnings or errors than usual, for the strip beside it. */
export interface LogBurst {
  /** The first position the stretch covers, and how many follow. */
  readonly position: number;
  readonly count: number;
  readonly level: "warn" | "error";
  /** From 0 to 1, how far past its usual share. */
  readonly strength: number;
  readonly errors: number;
  readonly warnings: number;
}

/**
 * The stretches of the shown lines, up to `buckets` of them top to bottom, whose share of errors or
 * warnings stands out, each read from up to `samples` lines.
 */
export function logBursts(
  lines: LogLines,
  shown: ShownLines,
  buckets: number,
  samples = 200,
): Array<LogBurst> {
  const bursts: Array<LogBurst> = [];
  if (shown.length === 0 || buckets <= 0) {
    return bursts;
  }
  // Never more stretches than lines, so each starts on a line of its own.
  const stretches = Math.min(buckets, shown.length);
  const per = shown.length / stretches;
  const reads = Math.max(1, Math.min(samples, Math.ceil(per)));
  for (let bucket = 0; bucket < stretches; bucket += 1) {
    let errors = 0;
    let warnings = 0;
    for (let sample = 0; sample < reads; sample += 1) {
      const position = Math.floor(bucket * per + (sample / reads) * per);
      const level = levelOf(lines, shown.at(Math.min(shown.length - 1, position)));
      errors += level === "error" ? 1 : 0;
      warnings += level === "warn" ? 1 : 0;
    }
    const errorShare = errors / reads;
    const warningShare = warnings / reads;
    // A stretch shows only past its usual share, so bursts stand out.
    const level = errorShare > 0.01 ? "error" : warningShare > 0.06 ? "warn" : null;
    if (level) {
      bursts.push({
        position: Math.floor(bucket * per),
        count: Math.max(1, Math.floor((bucket + 1) * per) - Math.floor(bucket * per)),
        level,
        strength: Math.min(1, 0.4 + (level === "error" ? errorShare / 0.08 : warningShare / 0.2)),
        errors: Math.round(errorShare * per),
        warnings: Math.round(warningShare * per),
      });
    }
  }
  return bursts;
}

function pad(value: number, width = 2): string {
  return String(Math.floor(value)).padStart(width, "0");
}

/**
 * A line's time as logs write it: the wall clock in `timeZone` to the millisecond
 * ("14:05:09.042"), or, from `origin`, the time since ("+01:02:09.042"). `short` leaves out the
 * milliseconds, for a phone.
 */
export function logStamp(
  at: number,
  timeZone: string,
  origin: number | null,
  short = false,
): string {
  const since = origin === null ? at : Math.max(0, at - origin);
  const ms = short ? "" : `.${pad(since % 1000, 3)}`;
  if (origin !== null) {
    const total = Math.floor(since / 1000);
    return `+${pad(total / 3600)}:${pad((total % 3600) / 60)}:${pad(total % 60)}${ms}`;
  }
  // Every zone in use is a whole number of minutes off, so seconds read the same everywhere.
  return `${wallClock(at, timeZone).time}:${pad((at / 1000) % 60)}${ms}`;
}
