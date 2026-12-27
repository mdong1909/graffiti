import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { ActionIcon, Button } from "@mantine/core";
import type { ButtonProps } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";

import { useShortcut, useShortcutProps } from "./shortcuts/react.tsx";
import { ShortcutTooltip } from "./ShortcutTooltip.tsx";

type PageActionButtonProps = {
  /** Does the same as a click, wherever focus is on the page. */
  shortcut: Shortcut;
  icon: Icon;
  /** What's on the button. */
  label: string;
  /** Its whole name, when the label is short for it: "Add equipment" for "Add". */
  name?: string;
  size?: Extract<ButtonProps["size"], "sm" | "compact-sm">;
  onClick: () => void;
};

/** What a page is mostly for, like adding to its list, by a click or a key that its tip shows. On a phone it's an icon. */
export const PageActionButton = ({
  shortcut,
  icon: ActionMark,
  label,
  name = label,
  size = "sm",
  onClick,
}: PageActionButtonProps) => {
  useShortcut(shortcut, onClick);

  const shortcutProps = useShortcutProps(shortcut);

  return (
    <>
      <ShortcutTooltip shortcut={shortcut} label={null} openDelay={250}>
        <Button
          {...shortcutProps}
          visibleFrom="xs"
          size={size}
          leftSection={<ActionMark size={size === "sm" ? 16 : 14} />}
          aria-label={name}
          onClick={onClick}
        >
          {label}
        </Button>
      </ShortcutTooltip>
      <ActionIcon
        {...shortcutProps}
        hiddenFrom="xs"
        size="lg"
        variant="filled"
        color="var(--mantine-primary-color-filled)"
        aria-label={name}
        onClick={onClick}
      >
        <ActionMark size={18} />
      </ActionIcon>
    </>
  );
};
