import { Tooltip } from "@mantine/core";
import { PlusIcon, SmileyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { Popover } from "./Popover.tsx";

import classes from "./Reactions.module.css";

/**
 * The button that adds a reaction: a smiley with a plus, opening `children`, the app's emoji
 * picker, which calls `pick` with what was picked, or `close`. It also closes on Escape and a
 * click outside. Shows while an element with the
 * global `reactions-hover` class around it is hovered or focused, always on touch screens, and
 * always with `always`. Hidden, it keeps its place. `ReactionChips` places it; draw one alone only
 * where a line has no chips row.
 */
export function ReactionAddButton({
  size,
  always = false,
  onPick,
  children,
}: {
  size: "xs" | "sm";
  always?: boolean | undefined;
  onPick: (emoji: string) => void;
  /** The picker, given `pick` to report an emoji and close, and `close` to close without one. */
  children: (picker: { pick: (emoji: string) => void; close: () => void }) => ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  const pick = (emoji: string) => {
    onPick(emoji);
    setOpened(false);
  };
  return (
    <Popover
      label="Add reaction"
      opened={opened}
      onChange={setOpened}
      position="bottom-start"
      shadow="md"
      withinPortal
    >
      <Popover.Target>
        <Tooltip label="Add reaction" openDelay={300} disabled={opened} withArrow>
          <button
            type="button"
            className={classes.add}
            data-size={size}
            data-always={always || undefined}
            data-open={opened || undefined}
            aria-label="Add reaction"
            aria-expanded={opened}
            onClick={() => setOpened((open) => !open)}
          >
            <SmileyIcon size={size === "xs" ? 14 : 16} />
            <PlusIcon size={size === "xs" ? 8 : 9} weight="bold" />
          </button>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown p={6}>
        {opened && children({ pick, close: () => setOpened(false) })}
      </Popover.Dropdown>
    </Popover>
  );
}
