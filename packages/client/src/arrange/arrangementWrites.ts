/** One write of an arrangement, on its way or waiting for the one before it. */
export interface ArrangementWrite<Saved> {
  /** What it writes: a newer write of the same part holds everything this one does. */
  part: string;
  /** What's saved, with this write made. */
  change: (saved: Saved) => Saved;
  /** Sends it, resolving to null, or to why it couldn't be saved. */
  send: () => Promise<string | null>;
  /** Told when it's dropped before it's sent. */
  dropped?: () => void;
}

const REPLACEMENT = "replacement";

/** How long a replacement waits for the edits before it, whose answer may never come. */
const REPLACEMENT_WAIT_MS = 5000;

/** The writes with no answer yet, the first of them on its way, and why the last edit failed. */
interface UnansweredWrites<Saved> {
  line: ReadonlyArray<ArrangementWrite<Saved>>;
  error: string | null;
}

/**
 * An arrangement's writes, sent one at a time: two on their way together can arrive in either
 * order, and the older list would be the one kept. While one is on its way only the newest edit
 * waits, since it holds the ones before it, and its answer is the one that counts.
 */
export class ArrangementWrites<Saved> {
  #state: UnansweredWrites<Saved> = { line: [], error: null };
  readonly #listeners = new Set<() => void>();

  readonly state = () => this.#state;
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  readonly clearError = () => this.#set(this.#state.line, null);

  /** Saves an edit, in place of a waiting one it holds and of a replacement still waiting. */
  edit(write: ArrangementWrite<Saved>) {
    this.#drop(write.part);
    this.#drop(REPLACEMENT);
    this.#add(write);
  }

  /**
   * Sends something that replaces the whole arrangement, like a preset, once the edits before it
   * are answered: one arriving after it would undo it. Resolves to why it couldn't, or `tooLong`
   * when they've had no answer for a few seconds, or null, as it does when it's dropped.
   */
  replace(send: () => Promise<string | null>, tooLong: string): Promise<string | null> {
    this.#drop(REPLACEMENT);
    const { promise, resolve } = Promise.withResolvers<string | null>();
    const giveUp = setTimeout(() => {
      resolve(tooLong);
      this.#drop(REPLACEMENT);
    }, REPLACEMENT_WAIT_MS);
    this.#add({
      part: REPLACEMENT,
      change: (saved) => saved,
      send: async () => {
        clearTimeout(giveUp);
        resolve(await send());
        return null;
      },
      dropped: () => {
        clearTimeout(giveUp);
        resolve(null);
      },
    });
    return promise;
  }

  /** Drops a replacement still waiting to be sent, for a Cancel. */
  readonly dropReplacement = () => this.#drop(REPLACEMENT);

  #drop(part: string) {
    const { line, error } = this.#state;
    const dropped = line.slice(1).filter((write) => write.part === part);
    this.#set(
      line.filter((write) => !dropped.includes(write)),
      error,
    );
    for (const write of dropped) {
      write.dropped?.();
    }
  }

  #add(write: ArrangementWrite<Saved>) {
    const { line } = this.#state;
    this.#set([...line, write], null);
    if (line.length === 0) {
      void this.#sendAll();
    }
  }

  async #sendAll() {
    for (let write = this.#state.line[0]; write; write = this.#state.line[0]) {
      const problem = await write.send();
      const { part } = write;
      const [, ...waiting] = this.#state.line;
      // Failed, but the edit waiting holds it too, and may still be saved.
      const held = waiting.some((other) => other.part === part);
      this.#set(waiting, held ? null : (problem ?? this.#state.error));
    }
  }

  #set(line: ReadonlyArray<ArrangementWrite<Saved>>, error: string | null) {
    this.#state = { line, error };
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
