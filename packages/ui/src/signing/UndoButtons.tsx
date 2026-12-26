import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { ActionIcon } from "@mantine/core";
import { ArrowUUpLeftIcon, ArrowUUpRightIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { useShortcut, useShortcutProps } from "../shortcuts/react.tsx";
import { ShortcutTooltip } from "../ShortcutTooltip.tsx";
import { REDO, UNDO } from "./shortcuts.ts";

type UndoButtonsProps = {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

/** Undo and redo for a toolbar, with their keys: ⌘Z, and ⌘Y or ⌘⇧Z. */
export const UndoButtons = ({ canUndo, canRedo, onUndo, onRedo }: UndoButtonsProps) => (
  <>
    <HistoryButton shortcut={UNDO} icon={ArrowUUpLeftIcon} isEnabled={canUndo} onPress={onUndo} />
    <HistoryButton shortcut={REDO} icon={ArrowUUpRightIcon} isEnabled={canRedo} onPress={onRedo} />
  </>
);

type HistoryButtonProps = {
  shortcut: Shortcut;
  icon: Icon;
  isEnabled: boolean;
  onPress: () => void;
};

const HistoryButton = ({ shortcut, icon: ButtonIcon, isEnabled, onPress }: HistoryButtonProps) => {
  // Bound even with nothing to do: left to the browser, ⌘Y opens its history.
  useShortcut(
    shortcut,
    () => {
      if (isEnabled) {
        onPress();
      }
    },
    { repeat: true },
  );

  return (
    <ShortcutTooltip shortcut={shortcut}>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={shortcut.does}
        disabled={!isEnabled}
        onClick={onPress}
        {...useShortcutProps(shortcut)}
      >
        <ButtonIcon size={16} />
      </ActionIcon>
    </ShortcutTooltip>
  );
};
