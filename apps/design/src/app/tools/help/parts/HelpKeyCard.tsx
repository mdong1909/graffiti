import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { Paper, Stack, Text } from "@mantine/core";

/**
 * A key and what it does, as a card: the keys to learn first, drawn `large`, or a picker's
 * trigger. `color` tints the words with where the key works (Search's violet).
 */
export function HelpKeyCard({
  keys,
  label,
  color,
  large = false,
}: {
  keys: ReadonlyArray<string>;
  label: string;
  color?: ToolColor;
  large?: boolean;
}) {
  return (
    <Paper withBorder radius="md" py={large ? "md" : "sm"} px={4}>
      <Stack gap={8} align="center">
        <KeyCaps keys={keys} size={large ? "lg" : undefined} />
        <Text size="xs" fw={500} {...(color && { c: tintText(color) })} ta="center">
          {label}
        </Text>
      </Stack>
    </Paper>
  );
}
