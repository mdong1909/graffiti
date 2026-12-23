import { Menu } from "@mantine/core";
import { PaletteIcon } from "@phosphor-icons/react";

import { openAppearance } from "./appearancePanelStore.ts";
import { PaletteDot } from "./PaletteDot.tsx";

/** The account menu's Appearance item, ending in the current base's swatch: opens the panel. */
export function AppearanceMenuItem() {
  return (
    <Menu.Item
      leftSection={<PaletteIcon size={15} aria-hidden />}
      rightSection={<PaletteDot />}
      onClick={openAppearance}
    >
      Appearance
    </Menu.Item>
  );
}
