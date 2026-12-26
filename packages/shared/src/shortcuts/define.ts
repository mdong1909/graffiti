import type { Icon } from "@phosphor-icons/react";

import type { BrandColor, ToolColor } from "../theme/color.ts";
import { isReserved, parseShortcutKeys, samePress } from "./keys.ts";
import type { KeyPress, ShortcutKeySpec } from "./keys.ts";

/**
 * Where a group of shortcuts works, for the `?` pane and Help: Anywhere, a tool (In Inbox), or a
 * field that handles its own keys (In the editor), which is listed but never bound.
 */
export interface ShortcutGroup {
  id: string;
  /** How lists title it: “Anywhere”, “In Inbox”. */
  label: string;
  icon: Icon;
  color: ToolColor | BrandColor | "gray";
  /**
   * `anywhere`: works on every page, so it clashes with every other group. `place`: one page or
   * part of one. `field`: keys a text field or editor handles itself, listed but never bound.
   */
  where: "anywhere" | "place" | "field";
}

/** Declares a group of shortcuts, once, beside the shortcuts in it. */
export function defineShortcutGroup(group: ShortcutGroup): ShortcutGroup {
  return Object.freeze({ ...group });
}

/** A shortcut as declared: what it does and its default keys. */
export interface ShortcutDefinition {
  /**
   * Stable, like `"inbox.archive"`: a person’s own keys are saved against it, so it never changes
   * once shipped, and `keys` is only the default.
   */
  id: string;
  /** The default keys: `"E"`, `"mod+K"`, `["mod+K", "/"]` for either, `"G I"` for G then I. */
  keys: ShortcutKeySpec;
  /** What the `?` pane and Help say: “Archive”, “Next item”. */
  does: string;
  group: ShortcutGroup;
  /** A 14px Phosphor icon, for a menu item made from it (`shortcutAction`). */
  icon?: Icon | undefined;
  /** A menu item’s label when it differs from `does`: “Archive” for “Archive the open item”. */
  label?: string | undefined;
  /**
   * Approve, send, delete: answers only from the page itself or inside its `scope`, never from a
   * control or field, and never in the first half second after it’s bound, so a held or doubled
   * key can’t answer the next thing too.
   */
  consequential?: boolean | undefined;
}

/** A declared shortcut, with its default keys parsed. Pass it to `useShortcut` and the menus. */
export interface Shortcut extends ShortcutDefinition {
  readonly defaults: ReadonlyArray<KeyPress>;
}

/**
 * Declares a shortcut, once, at module level beside the feature it belongs to. Binding it
 * (`useShortcut`), its hints, its menu item (`shortcutAction`), `aria-keyshortcuts`, and the
 * `?` pane all read it, so none of them can disagree. Throws on keys it can’t read or keys the
 * browser keeps (⌘W, ⌘T).
 */
export function defineShortcut(definition: ShortcutDefinition): Shortcut {
  const defaults = parseShortcutKeys(definition.keys);
  if (defaults.length === 0) {
    throw new Error(`Shortcut ${definition.id} has no keys.`);
  }
  if (defaults.some(isReserved)) {
    throw new Error(`Shortcut ${definition.id} uses keys the browser keeps for itself.`);
  }
  return Object.freeze({ ...definition, defaults });
}

/** Two shortcuts that answer the same keys where both can work. */
export interface ShortcutConflict {
  a: Shortcut;
  b: Shortcut;
}

/**
 * Every pair of shortcuts with the same keys where both can work: in one group, or one of them
 * Anywhere. Shortcuts with the same id (one declared twice) count too. Fields’ keys are left out,
 * since the field handles them before any shortcut. Test an app’s full list with it.
 */
export function findShortcutConflicts(
  shortcuts: ReadonlyArray<Shortcut>,
): ReadonlyArray<ShortcutConflict> {
  const bound = shortcuts.filter((shortcut) => shortcut.group.where !== "field");
  const conflicts: Array<ShortcutConflict> = [];
  for (const [index, a] of bound.entries()) {
    for (const b of bound.slice(index + 1)) {
      const together =
        a.group.id === b.group.id || a.group.where === "anywhere" || b.group.where === "anywhere";
      const clash = a.defaults.some((press) => b.defaults.some((other) => overlaps(press, other)));
      if (a.id === b.id || (together && clash)) {
        conflicts.push({ a, b });
      }
    }
  }
  return conflicts;
}

/** Same keys, or a single key that starts the other’s sequence, so the sequence would wait. */
function overlaps(a: KeyPress, b: KeyPress): boolean {
  if (samePress(a, b)) {
    return true;
  }
  return startsSequence(a, b) || startsSequence(b, a);
}

/** Whether `chord` is the first key of `sequence`. */
function startsSequence(chord: KeyPress, sequence: KeyPress): boolean {
  return (
    chord.kind === "chord" &&
    sequence.kind === "sequence" &&
    samePress(chord, { kind: "chord", step: sequence.steps[0] })
  );
}
