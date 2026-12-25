/** An end of the list with more behind it. */
export type ListEnd = "before" | "after";

/** Loads the next rows at an end, and settles once they're in the list. */
export type LoadRows = () => Promise<void> | void;

/** How long rows that loaded may take to reach the list before it asks again, in milliseconds. */
const EMPTY_WAITS_MS = [500, 1000, 2000];

/**
 * Loads more rows at a list's ends: one request at a time for each, and none again until the last
 * one brought rows or someone asks to retry it, so a server that keeps failing isn't asked forever.
 *
 * A load can also succeed and bring nothing: fate answers at once, without a request, while the
 * page is still hydrating. That one is asked for again a few times, then counts as failed.
 */
export class ListEnds {
  readonly #asked = new Set<ListEnd>();
  readonly #waiting = new Set<ListEnd>();
  /** How many loads in a row brought nothing. */
  readonly #empty = new Map<ListEnd, number>();
  readonly #timers = new Map<ListEnd, ReturnType<typeof setTimeout>>();
  readonly #told: (end: ListEnd, failed: boolean) => void;

  constructor(told: (end: ListEnd, failed: boolean) => void) {
    this.#told = told;
  }

  /** Lets both ends load again, since the rows changed or the list left the page. */
  changed(): void {
    this.#asked.clear();
    this.#empty.clear();
    for (const timer of this.#timers.values()) {
      clearTimeout(timer);
    }
    this.#timers.clear();
  }

  /** Lets an end that failed load again. */
  retry(end: ListEnd): void {
    this.#asked.delete(end);
    this.#empty.delete(end);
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
    if (!failed && this.#asked.has(end)) {
      this.#awaitRows(end);
    }
    this.#told(end, failed);
  }

  /** Asks again unless the rows change soon. */
  #awaitRows(end: ListEnd): void {
    const empty = this.#empty.get(end) ?? 0;
    const wait = EMPTY_WAITS_MS[Math.min(empty, EMPTY_WAITS_MS.length - 1)];
    this.#timers.set(
      end,
      setTimeout(() => {
        this.#timers.delete(end);
        this.#empty.set(end, empty + 1);
        const failed = empty + 1 >= EMPTY_WAITS_MS.length;
        if (!failed) {
          this.#asked.delete(end);
        }
        this.#told(end, failed);
      }, wait),
    );
  }
}
