/**
 * Keyboard shortcuts, declared once: `defineShortcut` at module level, `useShortcut` where it
 * works, and the hints, menu items, `aria-keyshortcuts`, and `?` pane all read from those. See
 * the package README’s Keyboard shortcuts section.
 */
export {
  defineShortcut,
  defineShortcutGroup,
  findShortcutConflicts,
} from "@graffiti/shared/shortcuts/define.ts";
export type {
  Shortcut,
  ShortcutConflict,
  ShortcutDefinition,
  ShortcutGroup,
} from "@graffiti/shared/shortcuts/define.ts";
export type { ShortcutKeySpec, PressDisplay } from "@graffiti/shared/shortcuts/keys.ts";
export { DEFAULT_KEYMAP } from "@graffiti/shared/shortcuts/runtime.ts";
export type { ShortcutKeymap } from "@graffiti/shared/shortcuts/runtime.ts";
export {
  revealShortcuts,
  ShortcutListener,
  useHasKeyboard,
  useNextKey,
  useShortcut,
  useShortcutBound,
  useShortcutKeymap,
  useShortcutKeys,
  useShortcutProps,
} from "./react.tsx";
export type { ShortcutProps, UseShortcutOptions } from "./react.tsx";
