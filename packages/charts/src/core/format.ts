import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Clock } from "@graffiti/shared/time/time.ts";

/** `value` with `digits` decimals at most, dropping the zeros at the end: 1.20 is "1.2", 4.00 is "4". */
function trimmed(value: number, digits: number): string {
  return String(Number(value.toFixed(digits)));
}

/**
 * A duration as engineers read it in a chart, axes and tooltips alike: 0.42 ms, 4.2 ms, 12 ms,
 * 1.24 s, 2m 05s. Round values read round, so an axis says 1 s, 2 s, 5 s, 10 min.
 */
export function formatElapsed(ms: number): string {
  const size = Math.abs(ms);
  if (size === 0) {
    return "0";
  }
  if (size < 1) {
    return `${trimmed(ms, 2)} ms`;
  }
  if (size < 10) {
    return `${trimmed(ms, 1)} ms`;
  }
  if (size < 1000) {
    return `${Math.round(ms)} ms`;
  }
  if (size < 60_000) {
    return `${trimmed(ms / 1000, size < 10_000 ? 2 : 1)} s`;
  }
  const minutes = Math.floor(size / 60_000);
  const seconds = Math.round((size % 60_000) / 1000);
  if (seconds === 0) {
    return `${ms < 0 ? "-" : ""}${minutes} min`;
  }
  return `${ms < 0 ? "-" : ""}${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

/** A count, short, in the reader's region: 1,240, 18.4K, 2.1M, and two digits under ten (4.2, 0.42). */
export function formatCount(value: number, region: Clock["region"]): string {
  const numbers = numberFormats(region);
  const size = Math.abs(value);
  if (size >= 1e4) {
    return numbers.compact(value);
  }
  if (size > 0 && size < 10) {
    return numbers.number(value, { max: 1 - Math.floor(Math.log10(size)) });
  }
  return numbers.number(Math.round(value));
}

/**
 * Bytes, short, in powers of 1024 like every chart's sizes: 812 B, 14.2 KB, 512 MB, 1.5 GB. Round
 * sizes read round, so an axis says 256 MB, 512 MB, 1 GB.
 */
export function formatBytes(bytes: number): string {
  const size = Math.abs(bytes);
  if (size >= 1024 ** 3) {
    return `${trimmed(bytes / 1024 ** 3, 1)} GB`;
  }
  if (size >= 1024 ** 2) {
    return `${trimmed(bytes / 1024 ** 2, 1)} MB`;
  }
  if (size >= 1024) {
    return `${trimmed(bytes / 1024, 1)} KB`;
  }
  return `${Math.round(bytes)} B`;
}

/**
 * A share of a whole (0 to 1) as a percentage in the reader's region, with the digits its size
 * needs: 61%, 4.2%, 0.4%, 0.004%, 99.2%, 99.95%. A part never reads as 0% or 100%: near either
 * end it keeps digits until its first that isn't 0 or 9. `fine` keeps one more (61.3%, 4.21%), for
 * a tooltip that says exactly what a mark rounds.
 */
export function formatPercent(
  share: number,
  region: Pick<Clock["region"], "numbers">,
  { fine = false }: { readonly fine?: boolean } = {},
): string {
  const percent = share * 100;
  const tail = Math.min(percent, 100 - percent);
  const digits = tail >= 10 ? 0 : tail >= 1 ? 1 : 1 - Math.floor(Math.log10(tail));
  return `${numberFormats(region).number(percent, { max: tail <= 0 ? 0 : digits + (fine ? 1 : 0) })}%`;
}

/**
 * A change as a signed percentage in the reader's region, from a share (0.124 is 12.4% more):
 * +12.4%, −8%, +240%, and 0% for none. `fixed` keeps the one decimal under 100% (+17.0%) for a
 * column read down, so its values line up.
 */
export function formatChange(
  change: number,
  region: Clock["region"],
  { fixed = false }: { readonly fixed?: boolean } = {},
): string {
  const percent = change * 100;
  const size = Math.abs(percent);
  const sign = percent >= 0.05 ? "+" : percent <= -0.05 ? "−" : "";
  const digits = size < 100 ? 1 : 0;
  return `${sign}${numberFormats(region).number(size, { min: fixed ? digits : 0, max: digits })}%`;
}

/** How many times one amount is another, in the reader's region, to two digits: 1.4×, 3×, 12×, 270×, 1,200×. */
export function formatTimes(ratio: number, region: Pick<Clock["region"], "numbers">): string {
  const rounded = ratio < 99.5 ? ratio.toFixed(ratio < 9.95 ? 1 : 0) : ratio.toPrecision(2);
  return `${numberFormats(region).number(Number(rounded))}×`;
}
