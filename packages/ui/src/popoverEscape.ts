import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { XIcon } from "@phosphor-icons/react";
import type { RefObject } from "react";

import { useShortcut } from "./shortcuts/react.tsx";

const IN_A_POPOVER = defineShortcutGroup({
  id: "popover",
  label: "In a popover",
  icon: XIcon,
  color: "gray",
  where: "place",
});

/** A popover's own Esc, like a dialog's, so it's left out of an app's list of shortcuts. */
const CLOSE_POPOVER = defineShortcut({
  id: "popover.close",
  keys: "Esc",
  does: "Close",
  group: IN_A_POPOVER,
});

/**
 * Esc for a popover, wherever focus is while the popover is the topmost thing open: on the
 * button that opened it, inside it, or nowhere, as when a click inside removed what was focused.
 * `Popover` (`/ui/Popover`) closes on Esc through it, so use that rather than calling this.
 * `dropdown` is the popover's ref, and `close` closes it and puts focus back on what opened it.
 */
export function usePopoverEscape(
  opened: boolean,
  close: () => void,
  dropdown: RefObject<HTMLElement | null>,
): void {
  useShortcut(CLOSE_POPOVER, close, { when: opened, layer: dropdown, inText: true });
}
