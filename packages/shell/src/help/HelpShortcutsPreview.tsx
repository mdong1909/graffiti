import { ShortcutKeys } from "@graffiti/ui/ShortcutKeys";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { Button, Group, Text } from "@mantine/core";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";

import { HelpSection } from "./HelpSection.tsx";

/**
 * Help's home's first three shortcuts, with All shortcuts opening the full list: `all` is the
 * topic's page, or what opens it in the panel.
 */
export function HelpShortcutsPreview({
  shortcuts,
  all,
}: {
  shortcuts: ReadonlyArray<Shortcut>;
  all: LinkProps["href"] | (() => void);
}) {
  return (
    <HelpSection
      label="Shortcuts"
      gap={4}
      action={
        typeof all === "string" ? (
          <Button component={Link} href={all} size="compact-xs" variant="subtle">
            All shortcuts
          </Button>
        ) : (
          <Button size="compact-xs" variant="subtle" onClick={all}>
            All shortcuts
          </Button>
        )
      }
    >
      {shortcuts.slice(0, 3).map((shortcut) => (
        <Group key={shortcut.id} justify="space-between" wrap="nowrap" py={3}>
          <Text size="sm">{shortcut.does}</Text>
          <ShortcutKeys shortcut={shortcut} />
        </Group>
      ))}
    </HelpSection>
  );
}
