import type { NumberFormats } from "./format/format.js";

/** The narrowest and widest a `DiffSize` bar gets, in pixels. */
const MIN_WIDTH = 8;
const MAX_WIDTH = 40;

/**
 * How wide a change's bar is, in pixels, for `lines` added and removed together: it grows with
 * the log of the size, so a one-line fix still shows and a thousand-line change stays in bounds.
 */
export function diffBarWidth(lines: number): number {
  return Math.max(
    MIN_WIDTH,
    Math.min(MAX_WIDTH, Math.round(Math.log2(Math.max(0, lines) + 1) * 5)),
  );
}

/** How much of the bar is green, as a whole percentage: half and half for an empty change. */
export function diffAddedShare(added: number, removed: number): number {
  const total = added + removed;
  return total === 0 ? 50 : Math.round((added / total) * 100);
}

/**
 * "1,204 added and 3 removed in 1 file", with the reader's `numbers`, leaving out the files when
 * they aren't known.
 */
export function diffSizeLabel(
  { added, removed, files }: { added: number; removed: number; files?: number | undefined },
  numbers: NumberFormats,
): string {
  const where = files === undefined ? "" : ` in ${numbers.count(files, "file")}`;
  return `${numbers.number(added)} added and ${numbers.number(removed)} removed${where}`;
}
