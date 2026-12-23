import { appearanceChanged, resetAppearance } from "@graffiti/shared/theme/appearance.ts";
import { ResetToDefaults } from "@graffiti/ui/ResetToDefaults";
import { useAppearance } from "@graffiti/ui/theme/useAppearance";
import { Group, Stack, Text } from "@mantine/core";

import { AppearanceForm } from "./AppearanceForm.tsx";

/**
 * Appearance as a settings page, for an app with one: the panel's form, with its colors across
 * the top and the rest beside a preview.
 */
export function AppearanceSettings() {
  const { appearance, update } = useAppearance();
  return (
    <Stack gap="var(--graffiti-section-gap)">
      <Group justify="space-between" wrap="nowrap">
        <Text component="h1" fw={700} fz={20}>
          Appearance
        </Text>
        <ResetToDefaults
          changed={appearanceChanged(appearance)}
          onReset={() => update(resetAppearance(appearance))}
        />
      </Group>
      <AppearanceForm appearance={appearance} onChange={update} layout="page" />
    </Stack>
  );
}
