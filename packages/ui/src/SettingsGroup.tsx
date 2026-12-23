import { Group, Stack, Text } from "@mantine/core";
import { useId } from "react";
import type { ReactNode } from "react";

/**
 * The settings of one part of a thing, in a card of several (a harness's accounts, what its new
 * threads start with): their name in a narrow column, with a `badge` under it for what they all
 * share, and the controls beside it, a gap apart. The names line up down the card, so it reads as
 * a list of parts. Where there's no room beside the name, as on a phone, the controls go under it.
 *
 * For a page of settings, each with a value to see at a glance, use `SettingsRow`.
 */
export function SettingsGroup({
  label,
  badge,
  children,
}: {
  label: string;
  badge?: ReactNode | undefined;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Group
      role="group"
      aria-labelledby={id}
      gap={12}
      align="flex-start"
      px="var(--graffiti-card-padding)"
      py={12}
      style={{ rowGap: 8 }}
    >
      <Stack gap={4} w={200} flex="none">
        <Text id={id} size="xs" fw={600} style={{ userSelect: "none" }}>
          {label}
        </Text>
        {badge && <div>{badge}</div>}
      </Stack>
      <Stack gap={8} flex="1 1 300px" miw={0}>
        {children}
      </Stack>
    </Group>
  );
}
