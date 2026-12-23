/** An end of the list with more behind it. */
export type ListEnd = "before" | "after";

/** Loads the next rows at an end, and settles once they're in the list. */
export type LoadRows = () => Promise<void> | void;

/**
 * Loads more rows at a list's ends: one request at a time for each, and none again until the last
 * one brought rows or someone asks to retry it, so a server that keeps failing isn't asked forever.
 */
export class ListEnds {
  readonly #asked = new Set<ListEnd>();
  readonly #waiting = new Set<ListEnd>();
  readonly #told: (end: ListEnd, failed: boolean) => void;

  constructor(told: (end: ListEnd, failed: boolean) => void) {
    this.#told = told;
  }

  /** Lets both ends load again, since the rows changed. */
  changed(): void {
    this.#asked.clear();
  }

  /** Lets an end that failed load again. */
  retry(end: ListEnd): void {
    this.#asked.delete(end);
    this.#told(end, false);
  }

  async load(end: ListEnd, load: LoadRows): Promise<void> {
    if (this.#waiting.has(end) || this.#asked.has(end)) {
      return;
    }
    this.#waiting.add(end);
    this.#asked.add(end);
    let failed = false;
    try {
      await load();
    } catch {
      failed = true;
    }
    this.#waiting.delete(end);
    this.#told(end, failed);
  }
}
