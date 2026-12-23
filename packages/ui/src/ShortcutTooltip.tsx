import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { Group, Tooltip } from "@mantine/core";
import type { TooltipProps } from "@mantine/core";
import type { ReactElement } from "react";

import { ShortcutHint } from "./ShortcutHint.tsx";

/**
 * A control’s tip with its keys after the label: `<ShortcutTooltip shortcut={ARCHIVE}>` around the
 * button. The keys show only while the shortcut is bound and the device has a keyboard, so the tip
 * and the key can’t disagree. `label` defaults to the shortcut’s own. It opens on hover and on
 * keyboard focus, so someone tabbing through always-on chrome, which shows no keys, still finds
 * them.
 */
export function ShortcutTooltip({
  shortcut,
  label = shortcut.label ?? shortcut.does,
  position,
  openDelay,
  children,
}: {
  shortcut: Shortcut;
  label?: string | undefined;
  position?: TooltipProps["position"] | undefined;
  openDelay?: number | undefined;
  children: ReactElement;
}) {
  return (
    <Tooltip
      {...(position !== undefined && { position })}
      {...(openDelay !== undefined && { openDelay })}
      events={{ hover: true, focus: true, touch: false }}
      label={
        <Group gap={6} wrap="nowrap">
          {label}
          <ShortcutHint shortcut={shortcut} />
        </Group>
      }
    >
      {children}
    </Tooltip>
  );
}
