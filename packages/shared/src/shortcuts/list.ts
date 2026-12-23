import type { Shortcut, ShortcutGroup } from "./define.ts";
import { isSingleCharacter } from "./keys.ts";

/** One group of a `ShortcutList`, with its shortcuts in the order they were listed. */
export interface ShortcutListGroup {
  group: ShortcutGroup;
  shortcuts: ReadonlyArray<Shortcut>;
}

/** A shortcut list laid out for the `?` pane: what works here, anywhere, then everywhere else. */
export interface ShortcutListLayout {
  /** Places with a shortcut bound right now. */
  here: ReadonlyArray<ShortcutListGroup>;
  anywhere: ReadonlyArray<ShortcutListGroup>;
  /** Other places, and the keys fields handle themselves: one row each, opened for the keys. */
  elsewhere: ReadonlyArray<ShortcutListGroup>;
}

/**
 * Splits shortcuts by group, in the order each group first appears, then sorts the groups:
 * a place counts as here when one of its shortcuts is bound now.
 */
export function layOutShortcuts(
  shortcuts: ReadonlyArray<Shortcut>,
  isBound: (shortcut: Shortcut) => boolean,
): ShortcutListLayout {
  const groups = new Map<string, { group: ShortcutGroup; shortcuts: Array<Shortcut> }>();
  for (const shortcut of shortcuts) {
    const entry = groups.get(shortcut.group.id);
    if (entry) {
      entry.shortcuts.push(shortcut);
    } else {
      groups.set(shortcut.group.id, { group: shortcut.group, shortcuts: [shortcut] });
    }
  }
  const here: Array<ShortcutListGroup> = [];
  const anywhere: Array<ShortcutListGroup> = [];
  const elsewhere: Array<ShortcutListGroup> = [];
  for (const entry of groups.values()) {
    if (entry.group.where === "anywhere") {
      anywhere.push(entry);
    } else if (entry.group.where === "place" && entry.shortcuts.some(isBound)) {
      here.push(entry);
    } else {
      elsewhere.push(entry);
    }
  }
  return { here, anywhere, elsewhere };
}

/**
 * Up to three single-letter keys the list answers outside fields, for the switch that turns them
 * off: “J, E, B”.
 */
export function singleLetterExamples(shortcuts: ReadonlyArray<Shortcut>): ReadonlyArray<string> {
  const letters = new Set<string>();
  for (const shortcut of shortcuts) {
    if (shortcut.group.where === "field") {
      continue;
    }
    for (const press of shortcut.defaults) {
      if (press.kind === "chord" && isSingleCharacter(press) && /^[a-z]$/i.test(press.step.key)) {
        letters.add(press.step.key.toUpperCase());
      }
    }
  }
  return [...letters].slice(0, 3);
}
