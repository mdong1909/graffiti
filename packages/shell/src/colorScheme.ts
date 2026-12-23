import type { MantineColorScheme } from "@mantine/core";

/** The color schemes a person can pick, in the order they're shown. */
export const COLOR_SCHEMES: ReadonlyArray<{ value: MantineColorScheme; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "auto", label: "System" },
];

/** The scheme a control's string value names, or `auto` for anything else. */
export function colorSchemeFrom(value: string): MantineColorScheme {
  return COLOR_SCHEMES.find((scheme) => scheme.value === value)?.value ?? "auto";
}
