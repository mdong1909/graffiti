import { Button, Popover, Stack, TextInput } from "@mantine/core";
import type { ButtonProps } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { CalendarBlankIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ShortcutPress } from "../ShortcutPress.tsx";
import { CHANGE_ISSUE_DUE } from "./shortcuts.ts";

import classes from "./IssueDueMenu.module.css";

type IssueDueMenuProps = {
  /** `YYYY-MM-DD`. */
  dueOn: string | null;
  /** The day in words. */
  label: string | null;
  isOverdue: boolean;
  onChange: (dueOn: string | null) => void;
  /** Whether its key works, for the one issue that's open. */
  hasShortcut?: boolean;
};

/** When an issue is due, to press and change. On a touch screen that opens the device's own date picker. */
export const IssueDueMenu = (props: IssueDueMenuProps) =>
  useMediaQuery("(pointer: coarse)") ? <TouchDue {...props} /> : <DuePopover {...props} />;

/**
 * An invisible date input over the button takes the tap, because iOS opens its picker only for a tap on the input
 * itself. The picker gives whole dates and can clear them, so each is saved as it's picked.
 */
const TouchDue = ({ dueOn, label, isOverdue, onChange }: IssueDueMenuProps) => (
  <div className={classes.touch}>
    <Button component="span" aria-hidden {...getButtonLook(isOverdue)}>
      {label ?? NO_DATE}
    </Button>
    <input
      // Set here and not as `value`, which React also writes to the attribute: iOS's Reset goes back to that.
      ref={(input) => {
        if (input) {
          input.value = dueOn ?? "";
        }
      }}
      type="date"
      className={classes.input}
      aria-label={label ? `Due: ${label}` : NO_DATE}
      onChange={(event) => {
        const next = event.currentTarget.value || null;

        if (next !== dueOn) {
          onChange(next);
        }
      }}
    />
  </div>
);

const DuePopover = ({
  dueOn,
  label,
  isOverdue,
  onChange,
  hasShortcut = false,
}: IssueDueMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(dueOn ?? "");

  const onOpenChange = (next: boolean) => {
    setIsOpen(next);
    setDraft(dueOn ?? "");
  };

  const save = (next: string | null) => {
    setIsOpen(false);

    if (next !== dueOn) {
      onChange(next);
    }
  };

  return (
    <Popover position="bottom-start" shadow="md" trapFocus opened={isOpen} onChange={onOpenChange}>
      <ShortcutPress shortcut={hasShortcut ? CHANGE_ISSUE_DUE : undefined}>
        <Popover.Target>
          <Button {...getButtonLook(isOverdue)} onClick={() => onOpenChange(!isOpen)}>
            {label ?? NO_DATE}
          </Button>
        </Popover.Target>
      </ShortcutPress>
      <Popover.Dropdown>
        {/* A date is typed a part at a time, so it's saved when they say so and not as it changes. */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(draft === "" ? null : draft);
          }}
        >
          <Stack gap="xs">
            <TextInput
              type="date"
              label="Due"
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
            />
            <Button type="submit" size="compact-sm">
              Save
            </Button>
            {dueOn && (
              <Button size="compact-sm" variant="default" onClick={() => save(null)}>
                Remove
              </Button>
            )}
          </Stack>
        </form>
      </Popover.Dropdown>
    </Popover>
  );
};

const getButtonLook = (isOverdue: boolean): ButtonProps => ({
  variant: "subtle",
  size: "compact-sm",
  color: isOverdue ? "red" : "gray",
  leftSection: <CalendarBlankIcon size={16} />,
});

const NO_DATE = "Add a due date";
