import { appearanceChanged, resetAppearance } from "@graffiti/shared/theme/appearance.ts";
import { FloatingPanel } from "@graffiti/ui/FloatingPanel";
import { ResetToDefaults } from "@graffiti/ui/ResetToDefaults";
import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import { useAppearance } from "@graffiti/ui/theme/useAppearance";
import { PaletteIcon } from "@phosphor-icons/react";

import { AppearanceForm } from "./AppearanceForm.tsx";
import { closeAppearance, useAppearanceOpen } from "./appearancePanelStore.ts";

/** Left out of an app's shortcut list, like a dialog's own Esc. */
export const CLOSE_APPEARANCE = defineShortcut({
  id: "appearance.close",
  keys: "Esc",
  does: "Close Appearance",
  group: defineShortcutGroup({
    id: "appearance",
    label: "In Appearance",
    icon: PaletteIcon,
    color: "violet",
    where: "place",
  }),
});

/**
 * Appearance as a floating panel, opened with `openAppearance()` from the account menu: the page
 * stays in view and usable behind it, so each change shows as it's made. It fills the screen on a
 * phone. `AppFrame` draws it; an app without `AppFrame` renders it once itself.
 */
export function AppearancePanel() {
  const opened = useAppearanceOpen();
  const { appearance, update } = useAppearance();
  return (
    <FloatingPanel
      opened={opened}
      onClose={closeAppearance}
      exit={CLOSE_APPEARANCE}
      title="Appearance"
      icon={PaletteIcon}
      size="xs"
      actions={
        <ResetToDefaults
          changed={appearanceChanged(appearance)}
          onReset={() => update(resetAppearance(appearance))}
        />
      }
      closeOnClickAway={false}
    >
      <AppearanceForm appearance={appearance} onChange={update} layout="panel" />
    </FloatingPanel>
  );
}
