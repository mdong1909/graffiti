import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import type { TooltipProps } from "@mantine/core";
import { cloneElement, useRef } from "react";
import type { HTMLAttributes, ReactElement, Ref } from "react";

import { useShortcut, useShortcutProps } from "./shortcuts/react.tsx";
import { ShortcutTooltip } from "./ShortcutTooltip.tsx";

type ShortcutPressProps = {
  /** Left out, the control is as it was. */
  shortcut: Shortcut | undefined;
  /** The tip's words, when they aren't the shortcut's own. */
  label?: string | undefined;
  position?: TooltipProps["position"];
  /** A button, or the `Menu.Target` or `Popover.Target` around one. It can't have a `ref` of its own. */
  children: ReactElement<HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> }>;
};

/** A control that a shortcut clicks, with the keys in its tip. It does nothing while the control is off or out of sight. */
export const ShortcutPress = ({ shortcut, ...props }: ShortcutPressProps) =>
  shortcut ? <PressedControl shortcut={shortcut} {...props} /> : props.children;

const PressedControl = ({
  shortcut,
  label,
  position,
  children,
}: ShortcutPressProps & { shortcut: Shortcut }) => {
  const control = useRef<HTMLElement>(null);

  useShortcut(shortcut, () => {
    if (
      !control.current ||
      control.current.matches(":disabled") ||
      control.current.getClientRects().length === 0
    ) {
      return false;
    }

    control.current.click();

    return true;
  });

  const shortcutProps = useShortcutProps(shortcut);

  return (
    <ShortcutTooltip shortcut={shortcut} label={label} position={position} openDelay={250}>
      {cloneElement(children, { ...shortcutProps, ref: control })}
    </ShortcutTooltip>
  );
};
