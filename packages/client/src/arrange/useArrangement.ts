import type {
  ArrangedSlots,
  Arrangement,
  SavedArrangement,
} from "@graffiti/shared/arrange/arrangement.ts";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { useFateClient } from "react-fate";

import { ArrangementWrites } from "./arrangementWrites.ts";
import type { ArrangementWrite } from "./arrangementWrites.ts";

export interface ArrangementOptions<Entry, Slot extends string, Setting> {
  /** Which of the account's arrangements it is, like "sidebar": everything drawing it shares its edits. */
  id: string;
  /** The account's stored row as it is now, `null` when it has none, or `undefined` until it's known. */
  stored: unknown;
  /** The starting list it follows: the default, or the preset it started from. */
  defaults: ArrangedSlots<Entry, Slot>;
  /** Stores the whole arrangement on the account, resolving to null, or to why it couldn't. */
  save: (saved: SavedArrangement<Entry, Slot, Setting>) => Promise<string | null>;
}

export interface ArrangementState<Entry, Slot extends string, Setting> {
  saved: SavedArrangement<Entry, Slot, Setting>;
  /** What to draw (`Arrangement.shown`). */
  shown: ArrangedSlots<Entry, Slot>;
  /** Whether the account's copy is known yet. Until then draw no entries; an edit does nothing. */
  known: boolean;
  /** True when it differs from the defaults, so Reset has something to undo. */
  customized: boolean;
  /** Why the last edit couldn't be saved, which is no longer shown, or null. */
  error: string | null;
  clearError: () => void;
  arrange: (update: (slots: ArrangedSlots<Entry, Slot>) => ArrangedSlots<Entry, Slot>) => void;
  /** Back to following the defaults, keeping settings. */
  reset: () => void;
  /** Sets one setting, or clears it with null. `save` stores it alone, apart from the rest. */
  setSetting: (key: string, setting: Setting | null, save?: () => Promise<string | null>) => void;
  /** Sends a write that replaces the whole arrangement, like a preset (`ArrangementWrites.replace`). */
  replace: (send: () => Promise<string | null>, tooLong: string) => Promise<string | null>;
  /** Drops a `replace` still waiting to be sent, for a Cancel. */
  dropReplacement: () => void;
}

/** Each account's writes, by arrangement, which outlast the component that made them. */
const writesOf = new WeakMap<ReturnType<typeof useFateClient>, Map<string, unknown>>();

function writesFor<Saved>(
  client: ReturnType<typeof useFateClient>,
  id: string,
): ArrangementWrites<Saved> {
  const all = writesOf.get(client) ?? new Map<string, unknown>();
  writesOf.set(client, all);
  const writes = all.get(id) ?? new ArrangementWrites<Saved>();
  all.set(id, writes);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an ID always names the same arrangement
  return writes as ArrangementWrites<Saved>;
}

/** The account's copy with the writes it doesn't have yet: those just answered, then the line. */
function withWrites<Saved>(
  copy: Saved,
  drawn: ReadonlyArray<ArrangementWrite<Saved>>,
  line: ReadonlyArray<ArrangementWrite<Saved>>,
): Saved {
  const answered = drawn.filter((write) => !line.includes(write));
  return [...answered, ...line].reduce((saved, { change }) => change(saved), copy);
}

/**
 * Keeps an arrangement in step with the account. It shows the account's copy with this browser's
 * unanswered edits on it. Each edit starts from what's shown and is saved whole, at once or after
 * the one before it, so a copy saved in another browser at the same moment gives way to the last
 * save. An edit that couldn't be saved goes, and `error` says why.
 */
export function useArrangement<Entry, Slot extends string, Setting, Stored>(
  arrangement: Arrangement<Entry, Slot, Setting, Stored>,
  { id, stored, defaults, save }: ArrangementOptions<Entry, Slot, Setting>,
): ArrangementState<Entry, Slot, Setting> {
  type Saved = SavedArrangement<Entry, Slot, Setting>;
  const client = useFateClient();
  const writes = useMemo(() => writesFor<Saved>(client, id), [client, id]);
  const { line, error } = useSyncExternalStore(writes.subscribe, writes.state, writes.state);
  const known = stored !== undefined;
  const copy = useMemo(
    () => (known ? arrangement.read(stored, defaults) : arrangement.empty),
    [arrangement, known, stored, defaults],
  );
  // fate defers what its views return, so `stored` has an answered edit a moment after the line lets
  // it go. Deferred the same way, both change in one render.
  const drawn = useDeferredValue(line);
  const saved = useMemo(() => withWrites(copy, drawn, line), [copy, drawn, line]);

  const latest = useRef({ known, copy, drawn, save });
  useEffect(() => {
    latest.current = { known, copy, drawn, save };
  }, [known, copy, drawn, save]);

  const edit = useCallback(
    (
      change: (current: Saved) => Saved,
      alone?: { part: string; send: () => Promise<string | null> },
    ) => {
      const page = latest.current;
      if (!page.known) {
        return;
      }
      if (alone) {
        writes.edit({ ...alone, change });
        return;
      }
      // From the line, not the last render: two edits can come before the page draws again.
      const next = change(withWrites(page.copy, page.drawn, writes.state().line));
      writes.edit({ part: "all", change: () => next, send: () => latest.current.save(next) });
    },
    [writes],
  );

  return {
    saved,
    shown: useMemo(() => arrangement.shown(saved, defaults), [arrangement, saved, defaults]),
    known,
    customized: arrangement.isCustomized(saved),
    error,
    clearError: writes.clearError,
    arrange: useCallback(
      (update) => edit((current) => arrangement.arrange(current, defaults, update)),
      [arrangement, defaults, edit],
    ),
    reset: useCallback(() => edit(arrangement.reset), [arrangement, edit]),
    setSetting: useCallback(
      (key, setting, saveAlone) =>
        edit(
          (current) => arrangement.withSetting(current, key, setting),
          saveAlone && { part: `setting:${key}`, send: saveAlone },
        ),
      [arrangement, edit],
    ),
    replace: useCallback((send, tooLong) => writes.replace(send, tooLong), [writes]),
    dropReplacement: writes.dropReplacement,
  };
}
