import type { ChartColor } from "../core/paint.ts";

/** A part of the heap drawn as its own band: the young generation, old space, code. */
export interface HeapSpace {
  readonly id: string;
  readonly label: string;
  readonly color: ChartColor;
}

/** The heap at one moment: bytes used in each space, by the space's id. */
export interface HeapSample {
  readonly at: number;
  readonly used: Readonly<Record<string, number>>;
}

/** A garbage collection: when, which kind, how long it paused the program, and what it freed. */
export interface GcEvent {
  readonly id: string;
  readonly at: number;
  /** A minor collection sweeps the young generation; a major one the whole heap. */
  readonly kind: "minor" | "major";
  /** How long the program stood still, in milliseconds. */
  readonly pause: number;
  /** Bytes freed. */
  readonly freed?: number | undefined;
  /** What set it off: "allocation failure", "idle", "heap limit". */
  readonly reason?: string | undefined;
}

/** Bytes as the axis reads them: in mebibytes, so its round steps read as whole megabytes. */
export const MEGABYTE = 1024 * 1024;

/** A sample's total across `spaces`, in bytes. */
export function heapTotal(sample: HeapSample, spaces: ReadonlyArray<HeapSpace>): number {
  return spaces.reduce((sum, space) => sum + (sample.used[space.id] ?? 0), 0);
}

/**
 * The spaces stacked, first at the bottom: for each space, each sample's floor and top in bytes.
 */
export function stackHeap(
  samples: ReadonlyArray<HeapSample>,
  spaces: ReadonlyArray<HeapSpace>,
): Map<string, Array<readonly [floor: number, top: number]>> {
  const floors = samples.map(() => 0);
  const bands = new Map<string, Array<readonly [number, number]>>();
  for (const space of spaces) {
    bands.set(
      space.id,
      samples.map((sample, at) => {
        const floor = floors[at] ?? 0;
        const top = floor + (sample.used[space.id] ?? 0);
        floors[at] = top;
        return [floor, top] as const;
      }),
    );
  }
  return bands;
}

/**
 * How fast the program allocated between each sample and the one before, in bytes a second: what
 * the heap grew by, plus what collections in between freed. The first sample has none (null).
 */
export function allocationRates(
  samples: ReadonlyArray<HeapSample>,
  spaces: ReadonlyArray<HeapSpace>,
  gcs: ReadonlyArray<GcEvent>,
): Array<number | null> {
  const sorted = [...gcs].sort((a, b) => a.at - b.at);
  let next = 0;
  return samples.map((sample, at) => {
    const before = samples[at - 1];
    if (!before) {
      return null;
    }
    let freed = 0;
    while (next < sorted.length && (sorted[next]?.at ?? Infinity) <= sample.at) {
      const gc = sorted[next];
      if (gc && gc.at > before.at) {
        freed += gc.freed ?? 0;
      }
      next += 1;
    }
    const seconds = (sample.at - before.at) / 1000;
    const grew = heapTotal(sample, spaces) - heapTotal(before, spaces);
    return seconds > 0 ? Math.max(0, grew + freed) / seconds : null;
  });
}

/** The collections counted by kind, the longest pause, and the time spent paused. */
export interface GcSummary {
  readonly minor: number;
  readonly major: number;
  readonly longest: GcEvent | null;
  readonly paused: number;
}

/** How many collections of each kind ran, the one that paused longest, and the pauses added up. */
export function summarizeGcs(gcs: ReadonlyArray<GcEvent>): GcSummary {
  let longest: GcEvent | null = null;
  let paused = 0;
  let minor = 0;
  for (const gc of gcs) {
    paused += gc.pause;
    if (gc.kind === "minor") {
      minor += 1;
    }
    if (!longest || gc.pause > longest.pause) {
      longest = gc;
    }
  }
  return { minor, major: gcs.length - minor, longest, paused };
}

/** A collection's mark radius in pixels: wider the longer it paused, so long pauses stand out. */
export function gcRadius(gc: GcEvent): number {
  return Math.min(9, 3 + Math.sqrt(Math.max(0, gc.pause)) * 0.75);
}
