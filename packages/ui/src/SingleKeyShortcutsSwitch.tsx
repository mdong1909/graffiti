import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { singleLetterExamples } from "@graffiti/shared/shortcuts/list.ts";
import { Group, Paper, Stack, Switch, Text } from "@mantine/core";

/**
 * The switch for single-letter shortcuts (J, E, B), which WCAG 2.1.4 asks for: someone using voice
 * control can type a letter by saying a word. The app saves `on` to the person’s account and
 * passes their choice to `useShortcutKeymap`; shortcuts with ⌘ or Ctrl keep working.
 */
export function SingleKeyShortcutsSwitch({
  shortcuts,
  on,
  onChange,
}: {
  /** The app’s shortcuts, to name a few of the letters it turns off. */
  shortcuts: ReadonlyArray<Shortcut>;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const examples = singleLetterExamples(shortcuts);
  return (
    <Paper withBorder radius="md" p="sm">
      <Group justify="space-between" wrap="nowrap" align="flex-start" gap="md">
        <Stack gap={2}>
          <Text size="sm" fw={500}>
            Single-letter shortcuts
          </Text>
          <Text size="xs" c="dimmed">
            {examples.length > 0
              ? `Turn off to keep ${examples.join(", ")}, and the others from answering.`
              : "Turn off to keep single letters from answering."}{" "}
            Shortcuts with ⌘ or Ctrl still work.
          </Text>
        </Stack>
        <Switch
          checked={on}
          onChange={(event) => onChange(event.currentTarget.checked)}
          size="sm"
          aria-label="Single-letter shortcuts"
        />
      </Group>
    </Paper>
  );
}
