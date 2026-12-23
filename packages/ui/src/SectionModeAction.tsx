import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import type { MantineColor } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import { DoneButton } from "./DoneButton.tsx";
import { SectionButton } from "./SectionButton.tsx";
import { useShortcut } from "./shortcuts/react.tsx";

import classes from "./SectionModeAction.module.css";

/**
 * A section heading's way in and out of a mode the section works in, in place, like Plan a
 * time: a compact link (`SectionButton`) that starts it, and while it's on, a filled
 * `DoneButton` that ends it, drawn at the heading's height. Pass the section `raised` while it's
 * on, so it lifts onto the raised surface Edit profile uses.
 *
 * Esc ends it too, through `exit`: a shortcut the app declares with `defineShortcut` (keys
 * `"Esc"`) and lists with its others, so its keyboard help shows it. It's bound only while the
 * mode is on, and a menu or dialog open on top keeps its own Esc.
 */
export function SectionModeAction({
  active,
  icon,
  label,
  onStart,
  onDone,
  exit,
  color,
  disabled = false,
}: {
  active: boolean;
  /** The link's icon, at 14px. */
  icon: Icon;
  /** What the link says: “Plan a time”. */
  label: string;
  onStart: () => void;
  onDone: () => void;
  /** Esc, as the app declared it. */
  exit: Shortcut;
  /** Done's color, for a mode with one of its own; the page's accent otherwise. */
  color?: MantineColor | undefined;
  /** The link waits, like while the page is still loading. */
  disabled?: boolean | undefined;
}) {
  useShortcut(exit, onDone, { when: active });
  if (!active) {
    return (
      <SectionButton icon={icon} disabled={disabled} onClick={onStart}>
        {label}
      </SectionButton>
    );
  }
  return (
    <div className={classes.done}>
      <DoneButton size="compact-sm" {...(color !== undefined && { color })} onClick={onDone} />
    </div>
  );
}
