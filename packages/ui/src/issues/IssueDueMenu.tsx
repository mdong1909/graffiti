import { Button, Popover, Stack, TextInput } from "@mantine/core";
import { CalendarBlankIcon } from "@phosphor-icons/react";
import { useState } from "react";

type IssueDueMenuProps = {
  /** `YYYY-MM-DD`. */
  dueOn: string | null;
  /** The day in words. */
  label: string | null;
  isOverdue: boolean;
  onChange: (dueOn: string | null) => void;
};

/** When an issue is due, to press and change. */
export const IssueDueMenu = ({ dueOn, label, isOverdue, onChange }: IssueDueMenuProps) => {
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
      <Popover.Target>
        <Button
          variant="subtle"
          size="compact-sm"
          color={isOverdue ? "red" : "gray"}
          leftSection={<CalendarBlankIcon size={16} />}
          onClick={() => onOpenChange(!isOpen)}
        >
          {label ?? "Add a due date"}
        </Button>
      </Popover.Target>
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
