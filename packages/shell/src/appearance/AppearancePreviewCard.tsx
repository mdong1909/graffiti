import type { Appearance } from "@graffiti/shared/theme/appearance.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { Anchor, Button, Card, Group, Stack, Text } from "@mantine/core";

import { STATUS_SAMPLES, TIME_SAMPLES } from "./appearanceOptions.ts";

/**
 * A profile's card in the current appearance, beside the settings page's form: words in each
 * weight, a button, a link, statuses in the picked status colors, and a time in the picked format.
 */
export function AppearancePreviewCard({ appearance }: { appearance: Appearance }) {
  return (
    <Card withBorder style={{ padding: "var(--graffiti-card-padding)" }} aria-label="Preview">
      <Stack gap="var(--graffiti-section-heading-gap)">
        <Group gap={10} wrap="nowrap">
          <AccountAvatar name="Maya Chen" src={null} size={36} />
          <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
            <Text fw={600} fz="sm">
              Maya Chen
            </Text>
            <Text fz="xs" c="dimmed">
              Systems Engineer
            </Text>
          </Stack>
          <Button size="xs" autoContrast tabIndex={-1}>
            Follow
          </Button>
        </Group>
        <Text fz="sm">
          Moved the{" "}
          <Anchor fz="sm" component="span">
            edge rota
          </Anchor>{" "}
          to the new scheduler.
        </Text>
        <Group gap={12}>
          {STATUS_SAMPLES.map((sample) => (
            <Group key={sample.state} gap={6} wrap="nowrap">
              <StatusDot
                state={sample.state}
                color={appearance.access.status === "safe" ? sample.safe : undefined}
              />
              <Text fz="xs" c="dimmed">
                {sample.label}
              </Text>
            </Group>
          ))}
        </Group>
        <Text fz="xs" style={{ color: "var(--mantine-color-placeholder)" }}>
          Yesterday at {TIME_SAMPLES[appearance.region.time]}
        </Text>
      </Stack>
    </Card>
  );
}
