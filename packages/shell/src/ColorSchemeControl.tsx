import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { SegmentedControl, Tooltip, useMantineColorScheme, VisuallyHidden } from "@mantine/core";
import type { MantineColorScheme } from "@mantine/core";
import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { COLOR_SCHEMES, colorSchemeFrom } from "./colorScheme.ts";

import classes from "./ColorSchemeControl.module.css";

const ICONS: Record<MantineColorScheme, Icon> = {
  light: SunIcon,
  dark: MoonIcon,
  auto: DesktopIcon,
};

/**
 * Light, dark, or following the system, saved by Mantine for this browser. `icons` is three small
 * segments with the names as tips, for a menu row beside a label (an account menu's Theme);
 * `labels` spells them out and fills its width, for a phone's menu.
 */
export function ColorSchemeControl({
  display = "icons",
  ...aria
}: {
  display?: "icons" | "labels" | undefined;
} & ({ "aria-label": string } | { "aria-labelledby": string })) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  // No segment is selected until the page hydrates: only the browser knows the saved scheme, and
  // showing it sooner would differ from the server's markup, which React keeps.
  const value = useHydrated() ? colorScheme : "";
  const onChange = (value: string) => setColorScheme(colorSchemeFrom(value));

  if (display === "labels") {
    return (
      <SegmentedControl
        {...aria}
        fullWidth
        size="xs"
        value={value}
        onChange={onChange}
        data={COLOR_SCHEMES.map(({ value, label }) => ({ value, label }))}
      />
    );
  }

  return (
    <SegmentedControl
      {...aria}
      size="xs"
      value={value}
      onChange={onChange}
      classNames={{ root: classes.icons, label: classes.iconOption }}
      data={COLOR_SCHEMES.map(({ value, label }) => {
        const SchemeIcon = ICONS[value];
        return {
          value,
          label: (
            <Tooltip label={label} position="bottom" openDelay={300} withArrow={false}>
              <span className={classes.icon}>
                <SchemeIcon size={14} aria-hidden />
                <VisuallyHidden>{label}</VisuallyHidden>
              </span>
            </Tooltip>
          ),
        };
      })}
    />
  );
}
