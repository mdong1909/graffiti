/**
 * What a server or a page keeps in memory for as long as it runs, for a test to start without. What
 * keeps something says how to forget it, so nothing else has to know of each.
 */
const kept = new Set<() => void>();

/** Has `forget`, which empties something kept in memory, run by `forgetMemory`. */
export function keepInMemory(forget: () => void): void {
  kept.add(forget);
}

/** Forgets everything kept in memory, as a new isolate or a reload does. Only tests call it. */
export function forgetMemory(): void {
  for (const forget of kept) {
    forget();
  }
}
