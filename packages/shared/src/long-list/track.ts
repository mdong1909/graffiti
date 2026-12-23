/**
 * Where things sit along one direction of a long list: its rows from top to bottom, its group
 * headings, or a grid's columns from left to right. Positions are in pixels from the first one's
 * start. `ChartRows` reads them for its canvas, and `LongList` for the page.
 */
export interface Track {
  readonly count: number;
  /** Every size together. */
  readonly total: number;
  /** Where `index` starts; `start(count)` is where the last one ends. */
  start(index: number): number;
  size(index: number): number;
  /** The one at `offset`, kept inside the track; 0 when it's empty. */
  at(offset: number): number;
}

/** A track where every size is the same, which costs nothing however many there are. */
export function evenTrack(count: number, size: number): Track {
  return {
    count,
    total: count * size,
    start: (index) => index * size,
    size: () => size,
    at: (offset) => clampIndex(Math.floor(offset / size), count),
  };
}

/** A track whose sizes are all known before anything is drawn. It reads each one once. */
export function knownTrack(count: number, sizeOf: (index: number) => number): Track {
  const starts = new Float64Array(count + 1);
  for (let index = 0; index < count; index += 1) {
    starts[index + 1] = startIn(starts, index) + sizeOf(index);
  }
  const start = (index: number) => startIn(starts, index);
  return {
    count,
    total: start(count),
    start,
    size: (index) => start(index + 1) - start(index),
    at: (offset) => lastAtOrBefore(count, start, offset),
  };
}

function startIn(starts: Float64Array, index: number): number {
  return starts[index] ?? 0;
}

function clampIndex(index: number, count: number): number {
  return Math.max(0, Math.min(count - 1, index));
}

/** The last of `count` things in order that starts at or before `offset`, by binary search. */
export function lastAtOrBefore(
  count: number,
  start: (index: number) => number,
  offset: number,
): number {
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (start(middle) <= offset) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/** How many measured rows the first guess counts as, so a tall first row doesn't set the average. */
const GUESS_WEIGHT = 8;

/**
 * A track measured as it's drawn. Anything not measured yet counts as the average of what has
 * been, starting from `typical`, so the scrollbar gets truer as someone reads. Measuring one and
 * finding one take a few steps, however many there are.
 *
 * It keeps two running sums over the measured sizes (their pixels, and how many there are) in
 * Fenwick trees, so a change of average moves everything after it without touching a row.
 */
export class MeasuredTrack implements Track {
  readonly count: number;
  readonly #typical: number;
  readonly #capacity: number;
  /** Each measured size, and NaN for the rest. */
  readonly #sizes: Float64Array;
  readonly #pixels: Float64Array;
  readonly #measured: Float64Array;
  #pixelSum = 0;
  #measuredSum = 0;

  constructor(count: number, typical: number) {
    this.count = count;
    this.#typical = typical;
    let capacity = 1;
    while (capacity < count) {
      capacity *= 2;
    }
    this.#capacity = capacity;
    this.#sizes = new Float64Array(count).fill(Number.NaN);
    this.#pixels = new Float64Array(capacity + 1);
    this.#measured = new Float64Array(capacity + 1);
  }

  /** What one that isn't measured counts as. */
  get average(): number {
    return (this.#typical * GUESS_WEIGHT + this.#pixelSum) / (GUESS_WEIGHT + this.#measuredSum);
  }

  get total(): number {
    return this.#pixelSum + (this.count - this.#measuredSum) * this.average;
  }

  start(index: number): number {
    let pixels = 0;
    let measured = 0;
    for (let node = Math.min(index, this.count); node > 0; node -= node & -node) {
      pixels += this.#pixels[node] ?? 0;
      measured += this.#measured[node] ?? 0;
    }
    return pixels + (Math.min(index, this.count) - measured) * this.average;
  }

  size(index: number): number {
    const size = this.#sizes[index];
    return size === undefined || Number.isNaN(size) ? this.average : size;
  }

  at(offset: number): number {
    const average = this.average;
    let index = 0;
    let left = offset;
    for (let step = this.#capacity; step > 0; step >>= 1) {
      const node = index + step;
      if (node > this.count) {
        continue;
      }
      const pixels = this.#pixels[node] ?? 0;
      const span = pixels + (step - (this.#measured[node] ?? 0)) * average;
      if (span <= left) {
        index = node;
        left -= span;
      }
    }
    return clampIndex(index, this.count);
  }

  /** Records a size as it's drawn. Says whether it changed. */
  measure(index: number, size: number): boolean {
    if (index < 0 || index >= this.count) {
      return false;
    }
    const before = this.#sizes[index] ?? Number.NaN;
    if (before === size) {
      return false;
    }
    this.#sizes[index] = size;
    this.#add(index, size - (Number.isNaN(before) ? 0 : before), Number.isNaN(before) ? 1 : 0);
    return true;
  }

  /**
   * The same track after its rows change: `shift` more of them before the first (fewer when it's
   * negative), then `count` in all. What's measured moves along, and what's new isn't measured.
   */
  resized(count: number, shift: number): MeasuredTrack {
    if (count === this.count && shift === 0) {
      return this;
    }
    const next = new MeasuredTrack(count, this.average);
    for (let index = Math.max(0, -shift); index < Math.min(this.count, count - shift); index += 1) {
      next.#sizes[index + shift] = this.#sizes[index] ?? Number.NaN;
    }
    next.#sum();
    return next;
  }

  #add(index: number, pixels: number, measured: number): void {
    this.#pixelSum += pixels;
    this.#measuredSum += measured;
    for (let node = index + 1; node <= this.#capacity; node += node & -node) {
      this.#pixels[node] = (this.#pixels[node] ?? 0) + pixels;
      this.#measured[node] = (this.#measured[node] ?? 0) + measured;
    }
  }

  /** Works out every sum again from the sizes. */
  #sum(): void {
    this.#pixelSum = 0;
    this.#measuredSum = 0;
    for (let node = 1; node <= this.#capacity; node += 1) {
      const size = this.#sizes[node - 1] ?? Number.NaN;
      if (!Number.isNaN(size)) {
        this.#pixelSum += size;
        this.#measuredSum += 1;
        this.#pixels[node] = (this.#pixels[node] ?? 0) + size;
        this.#measured[node] = (this.#measured[node] ?? 0) + 1;
      }
      const parent = node + (node & -node);
      if (parent <= this.#capacity) {
        this.#pixels[parent] = (this.#pixels[parent] ?? 0) + (this.#pixels[node] ?? 0);
        this.#measured[parent] = (this.#measured[parent] ?? 0) + (this.#measured[node] ?? 0);
      }
    }
  }
}
