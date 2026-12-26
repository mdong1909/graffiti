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
  useShortcutKeys,
  useShortcutsRevealed,
} from "./shortcuts/react.tsx";

/**
 * A control’s tip with its keys after the label: `<ShortcutTooltip shortcut={ARCHIVE}>` around the
 * button. The keys show only while the shortcut is bound and the device has a keyboard, so the tip
 * and the key can’t disagree. `label` defaults to the shortcut’s own; null leaves only the keys, for
 * a control that has its name on it, and no tip when there are none to show. It opens on hover and on
 * keyboard focus, so someone tabbing through always-on chrome, which shows no keys, still finds
 * them. While `?` is held (`revealShortcuts`) it shows on its own, as the keys alone, and
 * once the first key of its sequence is pressed (G), as only the key left to press.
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
  /**
   * Whether the control has its keys on it already, so the tip needn’t show them on its own, or at
   * all once only the key left to press would be in it.
   */
  showsKeys?: boolean | undefined;
  label?: string | null | undefined;
  position?: TooltipProps["position"] | undefined;
  openDelay?: number | undefined;
  children: ReactElement;
}) {
  const isBound = useShortcutBound(shortcut);
  const hasKeyboard = useHasKeyboard();
  // The person can turn a shortcut off, which leaves it bound but with no keys to show.
  const hasKeys = useShortcutKeys(shortcut).length > 0 && isBound && hasKeyboard;
  const isRevealed = useShortcutsRevealed() && hasKeys && !showsKeys;
  const nextKey = useNextKey(shortcut);
  return (
    <Tooltip
      // Undefined leaves it to hover and focus.
      {...((isRevealed || (nextKey && !showsKeys)) && { opened: true })}
      disabled={(nextKey !== null && showsKeys) || (label === null && !hasKeys)}
      {...(position !== undefined && { position })}
      {...(openDelay !== undefined && { openDelay })}
      events={{ hover: true, focus: true, touch: false }}
      label={
        nextKey ? (
          <KeyCaps keys={nextKey} />
        ) : isRevealed || label === null ? (
          <ShortcutKeys shortcut={shortcut} first />
        ) : (
          <Group gap={6} wrap="nowrap">
            {label}
            <ShortcutHint shortcut={shortcut} />
          </Group>
        )
      }
    >
      {children}
    </Tooltip>
  );
}
