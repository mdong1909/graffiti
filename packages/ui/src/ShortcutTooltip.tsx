import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { Group, Tooltip } from "@mantine/core";
import type { TooltipProps } from "@mantine/core";
import type { ReactElement } from "react";

import { KeyCaps } from "./KeyCaps.tsx";
import { ShortcutHint } from "./ShortcutHint.tsx";
import { ShortcutKeys } from "./ShortcutKeys.tsx";
import {
  useHasKeyboard,
  useNextKey,
  useShortcutBound,
  useShortcutsRevealed,
} from "./shortcuts/react.tsx";

/**
 * A control’s tip with its keys after the label: `<ShortcutTooltip shortcut={ARCHIVE}>` around the
 * button. The keys show only while the shortcut is bound and the device has a keyboard, so the tip
 * and the key can’t disagree. `label` defaults to the shortcut’s own. It opens on hover and on
 * keyboard focus, so someone tabbing through always-on chrome, which shows no keys, still finds
 * them. While `?` is held (`revealShortcuts`) it shows on its own, as the keys alone, and
 * once the first key of its sequence is pressed (G), as the label and the key left to press.
 */
export function ShortcutTooltip({
  shortcut,
  showsKeys = false,
  label = shortcut.label ?? shortcut.does,
  position,
  openDelay,
  children,
}: {
  shortcut: Shortcut;
  /** Whether the control has its keys on it already, so it needn’t show them on its own. */
  showsKeys?: boolean | undefined;
  label?: string | undefined;
  position?: TooltipProps["position"] | undefined;
  openDelay?: number | undefined;
  children: ReactElement;
}) {
  const isBound = useShortcutBound(shortcut);
  const hasKeyboard = useHasKeyboard();
  const isRevealed = useShortcutsRevealed() && isBound && hasKeyboard && !showsKeys;
  const nextKey = useNextKey(shortcut);
  const shownNextKey = showsKeys ? null : nextKey;
  return (
    <Tooltip
      // Undefined leaves it to hover and focus.
      {...((isRevealed || shownNextKey) && { opened: true })}
      {...(position !== undefined && { position })}
      {...(openDelay !== undefined && { openDelay })}
      events={{ hover: true, focus: true, touch: false }}
      label={
        isRevealed ? (
          <ShortcutKeys shortcut={shortcut} first />
        ) : (
          <Group gap={6} wrap="nowrap">
            {label}
            {shownNextKey ? <KeyCaps keys={shownNextKey} /> : <ShortcutHint shortcut={shortcut} />}
          </Group>
        )
      }
    >
      {children}
    </Tooltip>
  );
}
