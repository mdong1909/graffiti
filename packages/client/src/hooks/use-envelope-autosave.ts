import { isRefusedWrite } from "@graffiti/shared/fate/refusedWrite.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";

const FIRST_RETRY_MS = 2000;
const LONGEST_RETRY_MS = 60_000;

/** Why the latest edit isn't saved. */
export type AutosaveFailure = {
  error: unknown;
  /** The server said no, so nothing is tried again until the person edits or asks for it. */
  isRefused: boolean;
};

type AutosaveState = {
  /** Something was edited that the server hasn't confirmed, whether it's waiting, on its way or failed. */
  hasUnsaved: boolean;
  /** A save is on its way, or about to be. */
  isSaving: boolean;
  failure: AutosaveFailure | null;
};

type AutosaveOptions<T> = {
  /** Joins an edit to the one waiting, for edits that each hold only what changed. Otherwise the newer one wins. */
  merge?: (waiting: T, next: T) => T;
  delay?: number;
};

type EnvelopeAutosaveOptions<T> = AutosaveOptions<T> & {
  save: (data: T) => Promise<void>;
};

/** Wrapped in an object so null always means "nothing queued". */
type Queued<T> = { value: T | (() => T) };

const SAVED: AutosaveState = { hasUnsaved: false, isSaving: false, failure: null };

/**
 * Debounced autosave for the envelope editor (recipients, fields, settings).
 *
 * Only one save runs at a time and the latest edit always wins. If the user
 * keeps editing while a save is on the wire, their newest changes get saved
 * right after, never dropped.
 *
 * An edit whose save failed is kept until it's saved. It's sent again after a
 * delay that grows with each failure, unless the server refused it.
 *
 * A queued getter is read when the save is sent, not when it was queued, so a
 * save corrected by the response of the previous one (e.g. rows assigned an
 * ID by the server) is not sent with data captured before that correction.
 */
const createEnvelopeAutosave = <T>({
  save: firstSave,
  merge,
  delay = 1000,
}: EnvelopeAutosaveOptions<T>) => {
  let save = firstSave;
  const listeners = new Set<() => void>();

  let state = SAVED;
  let queued: Queued<T> | null = null;
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let failure: AutosaveFailure | null = null;
  let failuresInARow = 0;
  let isStopped = false;

  // TypeScript doesn't see that an edit can be queued during an await.
  const readQueued = (): Queued<T> | null => queued;

  const update = () => {
    state = {
      hasUnsaved: queued !== null || running !== null,
      isSaving: running !== null || (queued !== null && failure === null),
      failure,
    };

    for (const listener of listeners) {
      listener();
    }
  };

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const saveIn = (ms: number) => {
    clearTimer();

    timer = setTimeout(() => {
      timer = null;
      // The failure is in the state.
      commit().catch(() => undefined);
    }, ms);
  };

  const join = (waiting: Queued<T>, next: Queued<T>): Queued<T> =>
    merge ? { value: merge(read(waiting), read(next)) } : next;

  /**
   * Runs saves one at a time until the queue is empty. Anything queued
   * mid-save gets picked up on the next loop.
   */
  const saveQueued = async () => {
    while (queued) {
      const sent = queued;
      queued = null;

      try {
        await save(read(sent));

        failure = null;
        failuresInARow = 0;
      } catch (error) {
        const newer = readQueued();
        queued = newer ? join(sent, newer) : sent;

        failure = { error, isRefused: isRefusedWrite(error) };
        failuresInARow += 1;

        if (failuresInARow === 1) {
          logger.error(error);
        }

        // What was refused is no longer what would be sent.
        if (failure.isRefused && newer) {
          continue;
        }

        if (!failure.isRefused && !isStopped && timer === null) {
          saveIn(Math.min(FIRST_RETRY_MS * 2 ** (failuresInARow - 1), LONGEST_RETRY_MS));
        }

        throw error;
      }
    }
  };

  const commit = (): Promise<void> => {
    if (running) {
      return running;
    }

    if (!queued) {
      return Promise.resolve();
    }

    running = saveQueued().finally(() => {
      running = null;
      update();
    });

    update();

    return running;
  };

  /**
   * Skip the wait and save now. Rejects when something is still unsaved
   * after it, so what needs everything persisted can't go ahead without it.
   */
  const flush = async () => {
    clearTimer();
    await commit();
  };

  return {
    setSave: (next: typeof save) => {
      save = next;
    },

    triggerSave: (data: T | (() => T)) => {
      const next = { value: data };

      queued = queued ? join(queued, next) : next;
      saveIn(delay);
      update();
    },

    flush,

    /** Tries again now what couldn't be saved, for when what stopped it may have changed. */
    resend: () => {
      if (queued && failure) {
        flush().catch(() => undefined);
      }
    },

    start: () => {
      isStopped = false;

      if (queued && timer === null && !failure?.isRefused) {
        saveIn(delay);
      }
    },

    /** The page is gone. What was only waiting is still saved, and what failed was left behind on purpose. */
    stop: () => {
      isStopped = true;
      clearTimer();

      if (!failure) {
        commit().catch(() => undefined);
      }
    },

    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },

    getState: () => state,
  };
};

const read = <T>({ value }: Queued<T>): T => (value instanceof Function ? value() : value);

export const useEnvelopeAutosave = <T>(
  saveFn: (data: T) => Promise<void>,
  options: AutosaveOptions<T> = {},
) => {
  const [autosave] = useState(() =>
    createEnvelopeAutosave<T>({
      ...options,
      save: saveFn,
    }),
  );

  // saveFn closes over editor state, so give the queue the latest one without
  // starting a new queue for it.
  useLayoutEffect(() => autosave.setSave(saveFn), [autosave, saveFn]);

  const { hasUnsaved, isSaving, failure } = useSyncExternalStore(
    autosave.subscribe,
    autosave.getState,
    autosave.getState,
  );

  useEffect(() => {
    autosave.start();

    // Last-ditch attempt to save if the tab closes with unsaved edits.
    const onBeforeUnload = () => {
      autosave.flush().catch(() => undefined);
    };

    const onOnline = () => {
      if (!autosave.getState().failure?.isRefused) {
        autosave.resend();
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("online", onOnline);

    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("online", onOnline);
      autosave.stop();
    };
  }, [autosave]);

  return {
    triggerSave: autosave.triggerSave,
    flush: autosave.flush,
    resend: autosave.resend,
    /** `hasUnsaved` as it is now, for after an await. */
    readHasUnsaved: () => autosave.getState().hasUnsaved,
    hasUnsaved,
    isSaving,
    failure,
  };
};
