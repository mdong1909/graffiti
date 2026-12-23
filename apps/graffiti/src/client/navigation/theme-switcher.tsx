import type { ColorMode } from "@graffiti/shared/theme/appearance.ts";
import { useAppearance } from "@graffiti/ui/theme/useAppearance";
import { Center, SegmentedControl, VisuallyHidden } from "@mantine/core";
import { MonitorIcon, MoonStarsIcon, SunIcon } from "@phosphor-icons/react";

export const ThemeSwitcher = () => {
  const { appearance, update } = useAppearance();

  return (
    <SegmentedControl<ColorMode>
      radius="xl"
      value={appearance.mode}
      onChange={(mode) => update({ mode })}
      data={OPTIONS.map(({ value, label, Icon }) => ({
        value,
        label: (
          <Center>
            <Icon size={18} aria-hidden />
            <VisuallyHidden>{label}</VisuallyHidden>
          </Center>
        ),
      }))}
    />
  );
};

const OPTIONS = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonStarsIcon },
  { value: "auto", label: "System", Icon: MonitorIcon },
] as const;
