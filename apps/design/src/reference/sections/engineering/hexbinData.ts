// Made-up points for the hexbin demo: a million requests to a made-up files API, by response
// size and latency, from cache hits, ordinary reads, a slow database tail, and large exports;
// and 150,000 CI jobs by run time and time queued. Seeded, so every load draws the same.
import type { HexbinPoints } from "@graffiti/charts/hexbin/Hexbin.tsx";

import { random } from "./percentileBandsData.ts";

/** A million requests: x is the response size in bytes, y the latency in milliseconds. */
export function fileRequests(count = 1_000_000): HexbinPoints {
  const rand = random(4242);
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const kind = rand();
    let bytes: number;
    let ms: number;
    if (kind < 0.38) {
      // Cache hits: small and fast, whatever the size.
      bytes = Math.exp(8.6 + 0.9 * normal());
      ms = Math.exp(1.5 + 0.35 * normal());
    } else if (kind < 0.9) {
      // Ordinary reads: bigger responses take a little longer.
      bytes = Math.exp(9.8 + 1.3 * normal());
      ms = Math.exp(2.2 + 0.32 * Math.log(bytes) + 0.45 * normal());
    } else if (kind < 0.97) {
      // Waiting on a slow database: any size, a second or so.
      bytes = Math.exp(9.5 + 1.1 * normal());
      ms = Math.exp(6.8 + 0.5 * normal());
    } else {
      // Exports: megabytes, seconds in proportion.
      bytes = Math.exp(15.2 + 0.8 * normal());
      ms = Math.exp(-4.2 + 0.78 * Math.log(bytes) + 0.3 * normal());
    }
    x[index] = Math.max(60, bytes);
    y[index] = Math.max(1, ms);
  }
  return { length: count, x, y };
}

/** 150,000 CI jobs: x is minutes running, y minutes queued for a runner. */
export function ciJobs(count = 150_000): HexbinPoints {
  const rand = random(77);
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const integration = rand() < 0.35;
    const busy = rand() < 0.25;
    x[index] = Math.max(0.5, integration ? 22 + 5 * normal() : 6 + 1.8 * normal());
    // Integration jobs wait for the big runners, more so when the pool is busy.
    const wait = (integration ? 4 : 1.2) * (busy ? 2.6 : 1);
    y[index] = Math.max(0, wait * -Math.log(rand() || 1e-9) + 0.3 * normal());
  }
  return { length: count, x, y };
}
