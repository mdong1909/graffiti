import type {
  GcEvent,
  HeapSample,
  HeapSpace,
} from "@graffiti/charts/memory-timeline/MemoryTimeline.tsx";

// A made-up notes API process over half an hour: the young generation fills and empties with each
// minor collection, old space creeps up as a cache that never evicts keeps what it's given, and a
// big export at 20 minutes lands in large objects. The numbers are invented.

/** A repeatable stream of numbers from 0 to 1 (mulberry32), so the demo draws the same on every load. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const MB = 1024 * 1024;
const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const HEAP_SPACES: ReadonlyArray<HeapSpace> = [
  { id: "old", label: "Old space", color: "blue" },
  { id: "young", label: "Young generation", color: "teal" },
  { id: "large", label: "Large objects", color: "violet" },
  { id: "code", label: "Code", color: "gray" },
];

export const HEAP_LIMIT = 512 * MB;

/** When the half hour shown ends: today at 15:00. */
export const MEMORY_END = Date.UTC(2026, 11, 16, 15, 0);
export const MEMORY_RANGE = { from: MEMORY_END - 30 * MINUTE, to: MEMORY_END };

/** The made-up heap's samples and its collections. */
interface SimulatedHeap {
  readonly samples: ReadonlyArray<HeapSample>;
  readonly gcs: ReadonlyArray<GcEvent>;
}

/** A sample every 5 seconds, and every collection between them. */
function simulate(): SimulatedHeap {
  const rand = seeded(512);
  const samples: Array<HeapSample> = [];
  const gcs: Array<GcEvent> = [];
  let young = 4 * MB;
  let old = 96 * MB;
  let large = 6 * MB;
  const code = 18 * MB;
  const step = 5 * SECOND;
  for (let at = MEMORY_RANGE.from; at <= MEMORY_RANGE.to; at += step) {
    const minute = (at - MEMORY_RANGE.from) / MINUTE;
    // Busier between minutes 8 and 14, when a sync ran.
    const busy = minute > 8 && minute < 14 ? 2.2 : 1;
    young += (1.6 + rand() * 1.4) * busy * MB;
    if (young > 28 * MB) {
      const freed = young * (0.82 + rand() * 0.1);
      const promoted = young - freed - 2 * MB;
      gcs.push({
        id: `gc${gcs.length}`,
        at: at - rand() * step,
        kind: "minor",
        pause: 1.5 + rand() * 4 * busy,
        freed,
        reason: "Allocation failure",
      });
      old += Math.max(0, promoted) * 0.6;
      young = 2 * MB;
    }
    // The cache keeps a little of every request.
    old += 0.45 * MB * busy;
    if (minute > 20 && minute < 20.5) {
      large += 22 * MB;
    }
    if (old + young + large + code > 300 * MB || (minute > 24 && large > 60 * MB)) {
      const freedOld = old * (0.18 + rand() * 0.06);
      const freedLarge = minute > 22 ? large * 0.85 : 0;
      gcs.push({
        id: `gc${gcs.length}`,
        at,
        kind: "major",
        pause: 38 + rand() * 60,
        freed: freedOld + freedLarge,
        reason: freedLarge > 0 ? "Large objects released" : "Old space full",
      });
      old -= freedOld;
      large -= freedLarge;
    }
    samples.push({ at, used: { old, young, large, code } });
  }
  return { samples, gcs };
}

const SIMULATED = simulate();
export const HEAP_SAMPLES: ReadonlyArray<HeapSample> = SIMULATED.samples;
export const GC_EVENTS: ReadonlyArray<GcEvent> = SIMULATED.gcs;

/** Requests a minute over the same half hour, for the chart beside it. */
export const REQUESTS_PER_MINUTE: ReadonlyArray<number> = (() => {
  const rand = seeded(77);
  return Array.from({ length: 30 }, (_, minute) =>
    Math.round((minute > 8 && minute < 14 ? 2600 : 1100) * (0.85 + rand() * 0.3)),
  );
})();
