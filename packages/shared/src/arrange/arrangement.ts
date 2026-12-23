import { z } from "zod";

/**
 * Lists of known things people arrange, with defaults: a sidebar's pins, a homepage's panels.
 * An app declares one with `defineArrangement`, saying what an entry is, which slots (columns,
 * groups) hold entries, and how its stored rows read. What a person saved is a
 * `SavedArrangement`: its slots stay `null` until they change something, so they follow the
 * defaults as those change, and once customized, a default added later is slotted in once,
 * beside its neighbors. Everything here is plain data in and out, so it runs on the server and in
 * the browser; `useArrangement` keeps one in step with the account in the browser.
 */

/** Each slot's entries, in order. */
export type ArrangedSlots<Entry, Slot extends string> = Readonly<
  Record<Slot, ReadonlyArray<Entry>>
>;

/** What a person saved. */
export interface SavedArrangement<Entry, Slot extends string, Setting = never> {
  /** Their entries in each slot, or `null` while they follow the defaults as those change. */
  readonly slots: ArrangedSlots<Entry, Slot> | null;
  /** The starting list they chose (a preset), or `null` for the default. */
  readonly start: string | null;
  /** The keys of every default they've been given, so one they removed isn't brought back. */
  readonly seenDefaults: ReadonlyArray<string>;
  /** Per-entry or per-group settings by key (a panel's rows, a group folded), kept on reset. */
  readonly settings: Readonly<Record<string, Setting>>;
}

/**
 * An app's stored row read into an arrangement's parts, unchecked and any of them missing: the
 * core checks each entry and setting, and drops what doesn't fit.
 */
export interface StoredArrangementParts {
  /** Each slot's stored entries by its name, or `null` while it follows the defaults. */
  readonly slots?: Readonly<Partial<Record<string, ReadonlyArray<unknown>>>> | null | undefined;
  readonly start?: string | null | undefined;
  readonly seenDefaults?: ReadonlyArray<string> | undefined;
  /** Settings as `[key, setting]` pairs. */
  readonly settings?: ReadonlyArray<readonly [string, unknown]> | undefined;
}

/** How an app's own stored rows read and write, so they never need a migration. */
export interface ArrangementCodec<Entry, Slot extends string, Setting, Stored> {
  /** The parts of a stored row, or `null` for a row that holds nothing usable. */
  read: (stored: unknown) => StoredArrangementParts | null;
  write: (saved: SavedArrangement<Entry, Slot, Setting>) => Stored;
}

/** Entries that hold other entries one level deep, like a sidebar's folders. */
export interface ArrangementFolders<Entry> {
  /** A folder's entries, or `null` for an entry that isn't a folder. */
  items: (entry: Entry) => ReadonlyArray<Entry> | null;
  withItems: (folder: Entry, items: ReadonlyArray<Entry>) => Entry;
  maxItems: number;
}

export interface ArrangementSpec<Entry, Slot extends string, Setting, Stored> {
  slots: ReadonlyArray<Slot>;
  entry: z.ZodType<Entry>;
  key: (entry: Entry) => string;
  /** Whether an entry still exists. Unknown ones are dropped as they're read. */
  known?: ((entry: Entry) => boolean) | undefined;
  /**
   * Whether an entry is kept and saved but not drawn, like a tool an admin hid. It stays out of
   * `shown`, and an edit made while it's hidden puts it back where it was, after the entry that
   * was before it, so it's still in its place when it's shown again.
   */
  hidden?: ((entry: Entry) => boolean) | undefined;
  /** Rewrites an entry that moved, or returns `null` for one that's gone. */
  moved?: ((entry: Entry) => Entry | null) | undefined;
  /** Whether an entry may go in a slot; moves into one it doesn't fit are refused. */
  fits?: ((entry: Entry, slot: Slot) => boolean) | undefined;
  folders?: ArrangementFolders<Entry> | undefined;
  /** The most entries it holds, folders and what's in them counted. A full one gets no new defaults. */
  limit?: number | undefined;
  setting?: z.ZodType<Setting> | undefined;
  /** How the app's rows read and write: its own codec, or `storedAsSaved()` for a new store. */
  stored: ArrangementCodec<Entry, Slot, Setting, Stored>;
}

/** Where an entry is or goes: a slot, a folder in it or none, and an index there. */
export interface ArrangementPlace<Slot extends string> {
  slot: Slot;
  folder: string | null;
  index: number;
}

export interface Arrangement<Entry, Slot extends string, Setting = never, Stored = unknown> {
  readonly spec: ArrangementSpec<Entry, Slot, Setting, Stored>;
  /** Nothing saved: following the defaults. */
  readonly empty: SavedArrangement<Entry, Slot, Setting>;
  /**
   * Reads a stored row leniently: a bad or unknown entry drops on its own, renamed ones are
   * rewritten, repeats and anything past the limit go, and defaults it hasn't been given are
   * slotted in. `defaults` is the starting list it follows (the default, or its preset).
   */
  read: (
    stored: unknown,
    defaults: ArrangedSlots<Entry, Slot>,
  ) => SavedArrangement<Entry, Slot, Setting>;
  write: (saved: SavedArrangement<Entry, Slot, Setting>) => Stored;
  /**
   * What to draw: its own slots, or the defaults while it follows them, unknown and hidden entries
   * left out.
   */
  shown: (
    saved: SavedArrangement<Entry, Slot, Setting>,
    defaults: ArrangedSlots<Entry, Slot>,
  ) => ArrangedSlots<Entry, Slot>;
  isCustomized: (saved: SavedArrangement<Entry, Slot, Setting>) => boolean;
  /**
   * Changes the slots it shows (`shown`), so unknown entries go with the first edit. Customizing
   * from the defaults counts every default as given, and a change that ends up back at the
   * defaults follows them again.
   */
  arrange: (
    saved: SavedArrangement<Entry, Slot, Setting>,
    defaults: ArrangedSlots<Entry, Slot>,
    update: (slots: ArrangedSlots<Entry, Slot>) => ArrangedSlots<Entry, Slot>,
  ) => SavedArrangement<Entry, Slot, Setting>;
  /** Back to following the defaults, keeping per-entry settings. */
  reset: (saved: SavedArrangement<Entry, Slot, Setting>) => SavedArrangement<Entry, Slot, Setting>;
  /** Sets one key's setting, or clears it with `null`. */
  withSetting: (
    saved: SavedArrangement<Entry, Slot, Setting>,
    key: string,
    setting: Setting | null,
  ) => SavedArrangement<Entry, Slot, Setting>;
  withNewDefaults: (
    saved: SavedArrangement<Entry, Slot, Setting>,
    defaults: ArrangedSlots<Entry, Slot>,
  ) => SavedArrangement<Entry, Slot, Setting>;
  /** Every entry, those in folders included, slot by slot. */
  entries: (slots: ArrangedSlots<Entry, Slot>) => Array<Entry>;
  placeOf: (slots: ArrangedSlots<Entry, Slot>, key: string) => ArrangementPlace<Slot> | null;
  remove: (slots: ArrangedSlots<Entry, Slot>, key: string) => ArrangedSlots<Entry, Slot>;
  /** Puts `entry` at `place`. A folder only ever goes at a slot's top level. */
  insert: (
    slots: ArrangedSlots<Entry, Slot>,
    entry: Entry,
    place: ArrangementPlace<Slot>,
  ) => ArrangedSlots<Entry, Slot>;
  /**
   * Moves the entry with `key` to `place`, given as an index into the list as it is now, the
   * entry itself still counted, as a drop marker shows it. Refused where it doesn't fit.
   */
  move: (
    slots: ArrangedSlots<Entry, Slot>,
    key: string,
    place: ArrangementPlace<Slot>,
  ) => ArrangedSlots<Entry, Slot>;
}

function clamp(index: number, length: number): number {
  return Math.max(0, Math.min(index, length));
}

export function defineArrangement<Entry, Slot extends string, Setting = never, Stored = unknown>(
  spec: ArrangementSpec<Entry, Slot, Setting, Stored>,
): Arrangement<Entry, Slot, Setting, Stored> {
  const { key, folders } = spec;
  const itemsOf = (entry: Entry): ReadonlyArray<Entry> | null => folders?.items(entry) ?? null;
  const mapSlots = (
    slots: ArrangedSlots<Entry, Slot>,
    update: (entries: ReadonlyArray<Entry>, slot: Slot) => ReadonlyArray<Entry>,
  ): ArrangedSlots<Entry, Slot> =>
    slotRecord(spec.slots, (slot) => update(slots[slot] ?? [], slot));

  const entries = (slots: ArrangedSlots<Entry, Slot>): Array<Entry> =>
    spec.slots.flatMap((slot) => (slots[slot] ?? []).flatMap((entry) => itemsOf(entry) ?? [entry]));

  const count = (slots: ArrangedSlots<Entry, Slot>): number =>
    spec.slots.reduce(
      (sum, slot) =>
        sum +
        (slots[slot] ?? []).reduce(
          (inSlot, entry) => inSlot + 1 + (itemsOf(entry)?.length ?? 0),
          0,
        ),
      0,
    );

  const placeOf = (
    slots: ArrangedSlots<Entry, Slot>,
    wanted: string,
  ): ArrangementPlace<Slot> | null => {
    for (const slot of spec.slots) {
      for (const [index, entry] of (slots[slot] ?? []).entries()) {
        if (key(entry) === wanted) {
          return { slot, folder: null, index };
        }
        const inner = itemsOf(entry)?.findIndex((item) => key(item) === wanted) ?? -1;
        if (inner !== -1) {
          return { slot, folder: key(entry), index: inner };
        }
      }
    }
    return null;
  };

  const at = (
    slots: ArrangedSlots<Entry, Slot>,
    place: ArrangementPlace<Slot>,
  ): Entry | undefined => {
    const list = slots[place.slot] ?? [];
    if (place.folder === null) {
      return list[place.index];
    }
    const folder = list.find((entry) => key(entry) === place.folder);
    return folder === undefined ? undefined : itemsOf(folder)?.[place.index];
  };

  // A slot's top-level index of the entry with `wanted`, or of the folder holding it, or -1.
  const topLevelIndex = (list: ReadonlyArray<Entry>, wanted: string): number =>
    list.findIndex(
      (entry) =>
        key(entry) === wanted || (itemsOf(entry)?.some((item) => key(item) === wanted) ?? false),
    );

  const remove = (slots: ArrangedSlots<Entry, Slot>, wanted: string): ArrangedSlots<Entry, Slot> =>
    mapSlots(slots, (list) =>
      list.flatMap((entry) => {
        if (key(entry) === wanted) {
          return [];
        }
        const items = itemsOf(entry);
        return folders && items
          ? [
              folders.withItems(
                entry,
                items.filter((item) => key(item) !== wanted),
              ),
            ]
          : [entry];
      }),
    );

  const insert = (
    slots: ArrangedSlots<Entry, Slot>,
    entry: Entry,
    place: ArrangementPlace<Slot>,
  ): ArrangedSlots<Entry, Slot> =>
    mapSlots(slots, (list, slot) => {
      if (slot !== place.slot) {
        return list;
      }
      if (place.folder !== null && folders && itemsOf(entry) === null) {
        return list.map((each) => {
          const items = itemsOf(each);
          if (items === null || key(each) !== place.folder) {
            return each;
          }
          const next = [...items];
          next.splice(clamp(place.index, next.length), 0, entry);
          return folders.withItems(each, next);
        });
      }
      const next = [...list];
      next.splice(clamp(place.index, next.length), 0, entry);
      return next;
    });

  const move = (
    slots: ArrangedSlots<Entry, Slot>,
    wanted: string,
    place: ArrangementPlace<Slot>,
  ): ArrangedSlots<Entry, Slot> => {
    const from = placeOf(slots, wanted);
    const entry = from ? at(slots, from) : undefined;
    if (!from || entry === undefined || (spec.fits && !spec.fits(entry, place.slot))) {
      return slots;
    }
    // A folder can't go into a folder; dropping one there puts it beside the folder instead.
    const target =
      itemsOf(entry) !== null && place.folder !== null
        ? { slot: place.slot, folder: null, index: topLevelIndex(slots[place.slot], place.folder) }
        : place;
    const index =
      from.slot === target.slot && from.folder === target.folder && from.index < target.index
        ? target.index - 1
        : target.index;
    return insert(remove(slots, wanted), entry, { ...target, index });
  };

  // Every default counts as given once it's been offered; only the current ones are kept, so the
  // list never outgrows the defaults themselves.
  const defaultKeys = (defaults: ArrangedSlots<Entry, Slot>): Array<string> =>
    spec.slots.flatMap((slot) => (defaults[slot] ?? []).map(key));

  const withNewDefaults = (
    saved: SavedArrangement<Entry, Slot, Setting>,
    defaults: ArrangedSlots<Entry, Slot>,
  ): SavedArrangement<Entry, Slot, Setting> => {
    if (saved.slots === null) {
      return saved;
    }
    const seen = new Set(saved.seenDefaults);
    const unseen = spec.slots.some((slot) =>
      (defaults[slot] ?? []).some((entry) => !seen.has(key(entry))),
    );
    if (!unseen) {
      return saved;
    }
    let slots = saved.slots;
    for (const slot of spec.slots) {
      const order = (defaults[slot] ?? []).map(key);
      for (const [position, entry] of (defaults[slot] ?? []).entries()) {
        const wanted = key(entry);
        // Never at the cost of something they placed: a full arrangement is left as it is.
        if (
          seen.has(wanted) ||
          placeOf(slots, wanted) ||
          (spec.limit !== undefined && count(slots) >= spec.limit)
        ) {
          continue;
        }
        const list = slots[slot];
        const placesOf = (others: ReadonlyArray<string>) =>
          others.flatMap((other) => {
            const index = topLevelIndex(list, other);
            return index === -1 ? [] : [index];
          });
        const before = placesOf(order.slice(0, position));
        const after = placesOf(order.slice(position + 1));
        // After the nearest earlier default that's there, else before the nearest later one,
        // else first if it's first among the defaults and last if not.
        const index =
          before.length > 0
            ? Math.max(...before) + 1
            : after.length > 0
              ? Math.min(...after)
              : position === 0
                ? 0
                : list.length;
        slots = insert(slots, entry, { slot, folder: null, index });
      }
    }
    return { ...saved, slots, seenDefaults: defaultKeys(defaults) };
  };

  const empty: SavedArrangement<Entry, Slot, Setting> = {
    slots: null,
    start: null,
    seenDefaults: [],
    settings: {},
  };

  // An entry as stored made safe: checked, rewritten if it moved, and dropped if it's unknown.
  const cleanEntry = (raw: unknown): Entry | null => {
    const parsed = spec.entry.safeParse(raw);
    if (!parsed.success) {
      return null;
    }
    const entry = spec.moved ? spec.moved(parsed.data) : parsed.data;
    if (entry === null || (spec.known && itemsOf(entry) === null && !spec.known(entry))) {
      return null;
    }
    return entry;
  };

  const read = (
    stored: unknown,
    defaults: ArrangedSlots<Entry, Slot>,
  ): SavedArrangement<Entry, Slot, Setting> => {
    const parts = spec.stored.read(stored);
    if (parts === null) {
      return empty;
    }
    let slots: ArrangedSlots<Entry, Slot> | null = null;
    if (parts.slots !== null && parts.slots !== undefined) {
      const placed = new Set<string>();
      let room = spec.limit ?? Number.POSITIVE_INFINITY;
      const keep = (entry: Entry): boolean => {
        const wanted = key(entry);
        if (placed.has(wanted) || room <= 0) {
          return false;
        }
        placed.add(wanted);
        room -= 1;
        return true;
      };
      const raw = parts.slots;
      slots = slotRecord(spec.slots, (slot) =>
        (raw[slot] ?? []).flatMap((item): Array<Entry> => {
          const entry = cleanEntry(item);
          if (entry === null) {
            return [];
          }
          const items = itemsOf(entry);
          if (folders && items !== null) {
            const wanted = key(entry);
            if (placed.has(wanted)) {
              return [];
            }
            if (room <= 0) {
              return [];
            }
            placed.add(wanted);
            room -= 1;
            const inner = items
              .flatMap((each) => {
                const cleanedItem = cleanEntry(each);
                return cleanedItem === null || itemsOf(cleanedItem) !== null ? [] : [cleanedItem];
              })
              .slice(0, folders.maxItems)
              .filter(keep);
            return [folders.withItems(entry, inner)];
          }
          return keep(entry) ? [entry] : [];
        }),
      );
    }
    const settings: Record<string, Setting> = {};
    if (spec.setting) {
      for (const [settingKey, value] of parts.settings ?? []) {
        const parsed = spec.setting.safeParse(value);
        if (parsed.success) {
          settings[settingKey] = parsed.data;
        }
      }
    }
    return withNewDefaults(
      { slots, start: parts.start ?? null, seenDefaults: parts.seenDefaults ?? [], settings },
      defaults,
    );
  };

  const write = (saved: SavedArrangement<Entry, Slot, Setting>): Stored => spec.stored.write(saved);

  const drawn = (entry: Entry) =>
    (!spec.known || spec.known(entry)) && !(spec.hidden?.(entry) ?? false);
  const shown = (
    saved: SavedArrangement<Entry, Slot, Setting>,
    defaults: ArrangedSlots<Entry, Slot>,
  ): ArrangedSlots<Entry, Slot> =>
    mapSlots(saved.slots ?? defaults, (list) =>
      list.flatMap((entry) => {
        const items = itemsOf(entry);
        if (folders && items !== null) {
          return [folders.withItems(entry, items.filter(drawn))];
        }
        return drawn(entry) ? [entry] : [];
      }),
    );

  const isCustomized = (saved: SavedArrangement<Entry, Slot, Setting>) => saved.slots !== null;

  // `edited` with the hidden entries of `before` put back: each after the entry that was before it
  // in its list, wherever the edit took that one, else before the one after it, else where it was.
  const withHidden = (
    before: ArrangedSlots<Entry, Slot>,
    edited: ArrangedSlots<Entry, Slot>,
  ): ArrangedSlots<Entry, Slot> => {
    if (!spec.hidden) {
      return edited;
    }
    const isHidden = spec.hidden;
    let slots = edited;
    const restore = (
      list: ReadonlyArray<Entry>,
      home: (index: number) => ArrangementPlace<Slot>,
    ): void => {
      for (const [index, entry] of list.entries()) {
        if (!isHidden(entry) || placeOf(slots, key(entry))) {
          continue;
        }
        const earlier = list
          .slice(0, index)
          .toReversed()
          .map((other) => placeOf(slots, key(other)))
          .find((place) => place !== null);
        const later = list
          .slice(index + 1)
          .map((other) => placeOf(slots, key(other)))
          .find((place) => place !== null);
        const near = earlier ? { ...earlier, index: earlier.index + 1 } : later;
        const fallback = home(index);
        const place = near && (!spec.fits || spec.fits(entry, near.slot)) ? near : fallback;
        slots = insert(slots, entry, place);
      }
    };
    for (const slot of spec.slots) {
      const list = before[slot] ?? [];
      restore(list, (index) => ({ slot, folder: null, index }));
      for (const entry of list) {
        const items = itemsOf(entry);
        if (items !== null) {
          const folderKey = key(entry);
          restore(items, (index) =>
            placeOf(slots, folderKey)
              ? { slot, folder: folderKey, index }
              : { slot, folder: null, index: topLevelIndex(slots[slot], folderKey) },
          );
        }
      }
    }
    return slots;
  };

  const arrange = (
    saved: SavedArrangement<Entry, Slot, Setting>,
    defaults: ArrangedSlots<Entry, Slot>,
    update: (slots: ArrangedSlots<Entry, Slot>) => ArrangedSlots<Entry, Slot>,
  ): SavedArrangement<Entry, Slot, Setting> => {
    // Edits apply to what's drawn, so places counted on screen line up and unknown entries go.
    // Hidden ones aren't drawn but are kept, so they go back where they were.
    const slots = withHidden(saved.slots ?? defaults, update(shown(saved, defaults)));
    if (
      JSON.stringify(mapSlots(slots, (list) => list)) ===
      JSON.stringify(mapSlots(defaults, (list) => list))
    ) {
      return { ...saved, slots: null };
    }
    return {
      ...saved,
      slots,
      seenDefaults: saved.slots === null ? defaultKeys(defaults) : saved.seenDefaults,
    };
  };

  const reset = (
    saved: SavedArrangement<Entry, Slot, Setting>,
  ): SavedArrangement<Entry, Slot, Setting> => ({
    ...saved,
    slots: null,
  });

  const withSetting = (
    saved: SavedArrangement<Entry, Slot, Setting>,
    settingKey: string,
    setting: Setting | null,
  ): SavedArrangement<Entry, Slot, Setting> => {
    const { [settingKey]: _dropped, ...rest } = saved.settings;
    return { ...saved, settings: setting === null ? rest : { ...rest, [settingKey]: setting } };
  };

  return {
    spec,
    empty,
    read,
    write,
    shown,
    isCustomized,
    arrange,
    reset,
    withSetting,
    withNewDefaults,
    entries,
    placeOf,
    remove,
    insert,
    move,
  };
}

/** Each slot's value, as one record. */
function slotRecord<Slot extends string, Value>(
  slots: ReadonlyArray<Slot>,
  value: (slot: Slot) => Value,
): Record<Slot, Value> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it has a key for every slot
  return Object.fromEntries(slots.map((slot) => [slot, value(slot)])) as Record<Slot, Value>;
}

const savedSchema = z.object({
  slots: z.record(z.string(), z.array(z.unknown())).nullable().optional(),
  start: z.string().max(100).nullable().optional(),
  seenDefaults: z.array(z.string().max(500)).max(500).optional(),
  settings: z.record(z.string().max(500), z.unknown()).optional(),
});

/**
 * Stores an arrangement as `SavedArrangement` itself, for an app with no rows of its own to keep
 * reading. A save's input reads through `read` like a stored row, so the server never stores
 * anything it wouldn't read back.
 */
export function storedAsSaved<Entry, Slot extends string, Setting>(): ArrangementCodec<
  Entry,
  Slot,
  Setting,
  SavedArrangement<Entry, Slot, Setting>
> {
  return {
    read: (stored) => {
      const parsed = savedSchema.safeParse(stored);
      if (!parsed.success) {
        return null;
      }
      const { settings, ...rest } = parsed.data;
      return { ...rest, settings: Object.entries(settings ?? {}) };
    },
    write: (saved) => saved,
  };
}
