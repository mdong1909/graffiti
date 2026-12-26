import { Button, Checkbox, Group, Popover, Stack, Text } from "@mantine/core";
import { TagIcon } from "@phosphor-icons/react";

import { Badge } from "../Badge.tsx";
import { ShortcutPress } from "../ShortcutPress.tsx";
import { CHANGE_ISSUE_CATEGORIES } from "./shortcuts.ts";

type Category = {
  id: string;
  name: string;
};

type IssueCategoryPickerProps = {
  picked: ReadonlyArray<Category>;
  /** The estate's own list. */
  categories: ReadonlyArray<Category>;
  onChange: (categoryIds: Array<string>) => void;
  /** Whether its key works, for the one issue that's open. */
  hasShortcut?: boolean;
};

/** What an issue is about, and a list to change that. */
export const IssueCategoryPicker = ({
  picked,
  categories,
  onChange,
  hasShortcut = false,
}: IssueCategoryPickerProps) => (
  <Group gap={6}>
    {picked.map(({ id, name }) => (
      <Badge key={id}>{name}</Badge>
    ))}
    <Popover position="bottom-start" shadow="md" trapFocus>
      <ShortcutPress shortcut={hasShortcut ? CHANGE_ISSUE_CATEGORIES : undefined}>
        <Popover.Target>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            ml={picked.length === 0 ? -8 : undefined}
            leftSection={<TagIcon size={16} />}
          >
            {picked.length > 0 ? "Edit" : "Add categories"}
          </Button>
        </Popover.Target>
      </ShortcutPress>
      <Popover.Dropdown mah={320} style={{ overflowY: "auto" }}>
        {categories.length > 0 ? (
          <Checkbox.Group
            aria-label="Categories"
            value={picked.map(({ id }) => id)}
            onChange={onChange}
          >
            <Stack gap="xs">
              {categories.map(({ id, name }) => (
                <Checkbox key={id} value={id} label={name} />
              ))}
            </Stack>
          </Checkbox.Group>
        ) : (
          <Text size="sm" c="dimmed">
            The estate has no categories yet
          </Text>
        )}
      </Popover.Dropdown>
    </Popover>
  </Group>
);
