// A made-up parameter sweep for the parallel coordinates demo: 3,000 load test runs of an invented
// key-value store, each with its threads, batch size, allocator, cache size, and compression set,
// and its throughput, p99 latency, and memory measured. Every number comes from a seeded random.
import { BYTE_TICKS } from "@graffiti/charts/core/axes.ts";
import type {
  SweepAxis,
  SweepRun,
} from "@graffiti/charts/parallel-coordinates/ParallelCoordinates.tsx";

import { random } from "./linesAndAreasData.ts";

const MIB = 1024 ** 2;

export const ALLOCATORS = ["system", "arena", "slab"];
export const COMPRESSIONS = ["none", "lz4", "zstd"];

/** The sweep's axes without their formats, which the demo adds in the reader's region. */
export const SWEEP_AXES: ReadonlyArray<SweepAxis> = [
  { id: "threads", label: "Threads", kind: "parameter", log: true },
  { id: "batch", label: "Batch size", kind: "parameter", log: true },
  { id: "allocator", label: "Allocator", kind: "parameter", categories: ALLOCATORS },
  { id: "cache", label: "Cache", kind: "parameter", log: true, ticks: BYTE_TICKS },
  { id: "compression", label: "Compression", kind: "parameter", categories: COMPRESSIONS },
  { id: "throughput", label: "Throughput", kind: "result", better: "higher" },
  { id: "p99", label: "p99 latency", kind: "result", log: true, better: "lower" },
  {
    id: "memory",
    label: "Memory",
    kind: "result",
    better: "lower",
    ticks: Array.from({ length: 8 }, (_, index) => (index + 1) * 1024 ** 3),
  },
];

function pick(next: () => number, from: ReadonlyArray<number>): number {
  return from[Math.floor(next() * from.length)] ?? 0;
}

function makeRuns(count: number, seed: number): Array<SweepRun> {
  const next = random(seed);
  return Array.from({ length: count }, (_, index): SweepRun => {
    const threads = pick(next, [1, 2, 4, 8, 16, 32, 64]);
    const batch = pick(next, [1, 4, 16, 64, 256, 1024, 4096]);
    const allocator = Math.floor(next() * ALLOCATORS.length);
    const cache = pick(next, [64, 128, 256, 512, 1024, 2048]);
    const compression = Math.floor(next() * COMPRESSIONS.length);
    const noise = () => 1 + (next() + next() - 1) * 0.12;
    // More threads help until they contend; batches help until they wait; slab and lz4 are cheap.
    const scaling = Math.min(threads, 16) * (threads > 16 ? 0.85 : 1);
    const batching = Math.log2(batch + 1) / (1 + batch / 2048);
    const allocatorCost = [1, 0.85, 0.78][allocator] ?? 1;
    const compressionCost = [1, 0.9, 1.3][compression] ?? 1;
    const cacheHit = 0.5 + 0.45 * Math.min(1, Math.log2(cache / 32) / 6);
    const throughput =
      ((9000 * scaling * batching * cacheHit) / (allocatorCost * compressionCost)) * noise();
    const p99 =
      (0.4 + batch / 900 + (threads > 16 ? threads / 18 : 0)) *
      allocatorCost *
      compressionCost *
      (1.4 - cacheHit) *
      noise() *
      (next() < 0.03 ? 4 : 1);
    const memory =
      (cache * 1.1 + threads * 18 + batch * 0.05) * (compression === 0 ? 1.25 : 1) * noise();
    return {
      id: `run-${String(index + 1).padStart(4, "0")}`,
      values: {
        threads,
        batch,
        allocator,
        cache: cache * MIB,
        compression,
        throughput,
        p99,
        memory: memory * MIB,
      },
    };
  });
}

/** 3,000 runs across every combination, more or less. */
export const SWEEP_RUNS: ReadonlyArray<SweepRun> = makeRuns(3000, 808);
/** A smaller sweep, 240 runs, for a phone. */
export const SMALL_SWEEP_RUNS: ReadonlyArray<SweepRun> = makeRuns(240, 909);
