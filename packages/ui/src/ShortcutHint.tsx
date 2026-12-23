import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";

import { ShortcutKeys } from "./ShortcutKeys.tsx";
import { useHasKeyboard, useShortcutBound } from "./shortcuts/react.tsx";

/**
 * The keys at the end of a menu item, button, or row: shown only while the shortcut is bound on
 * this page and the device has a keyboard, so a hint never names a key that does nothing. Menus
 * made from actions draw it themselves (`shortcutAction`).
 */
export function ShortcutHint({ shortcut }: { shortcut: Shortcut }) {
  const bound = useShortcutBound(shortcut);
  const keyboard = useHasKeyboard();
  return bound && keyboard ? <ShortcutKeys shortcut={shortcut} first /> : null;
}
