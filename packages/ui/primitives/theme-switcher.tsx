import { useIsMounted } from "@graffiti/lib/client-only/hooks/use-is-mounted";
import { Center, SegmentedControl, VisuallyHidden } from "@mantine/core";
import { MonitorIcon, MoonStarsIcon, SunIcon } from "@phosphor-icons/react";
import { Theme, useTheme } from "remix-themes";

export const ThemeSwitcher = () => {
  const [theme, setTheme] = useTheme();
  const isMounted = useIsMounted();

  // The saved theme is only known in the browser, so nothing is marked selected until then.
  const value = !isMounted
    ? ""
    : theme === Theme.LIGHT
      ? "light"
      : theme === Theme.DARK
        ? "dark"
        : "system";

  return (
    <SegmentedControl
      radius="xl"
      value={value}
      onChange={(next) =>
        setTheme(next === "light" ? Theme.LIGHT : next === "dark" ? Theme.DARK : null)
      }
      data={OPTIONS.map(({ value: option, label, Icon }) => ({
        value: option,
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
  { value: "system", label: "System", Icon: MonitorIcon },
];
