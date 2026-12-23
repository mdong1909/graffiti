import { Group, Text } from "@mantine/core";
import { AppleLogoIcon, LinuxLogoIcon, WindowsLogoIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

export type Platform = "macos" | "windows" | "linux";

/** Each platform's mark and name. Apple's and Windows' marks are solid; Linux's penguin is drawn. */
export const PLATFORMS: Readonly<
  Record<Platform, { readonly icon: Icon; readonly name: string; readonly fill: boolean }>
> = {
  macos: { icon: AppleLogoIcon, name: "macOS", fill: true },
  windows: { icon: WindowsLogoIcon, name: "Windows", fill: true },
  linux: { icon: LinuxLogoIcon, name: "Linux", fill: false },
};

/**
 * An operating system's mark, so every place that says where something runs draws macOS, Windows
 * and Linux alike. With `named`, its name follows the mark.
 *
 * ```tsx
 * <PlatformMark platform="macos" size={16} named />
 * ```
 */
export function PlatformMark({
  platform,
  size = 16,
  named = false,
}: {
  platform: Platform;
  size?: number | undefined;
  named?: boolean | undefined;
}): ReactElement {
  const { icon: Mark, name, fill } = PLATFORMS[platform];
  const mark = (
    <Mark
      size={size}
      weight={fill ? "fill" : "regular"}
      aria-label={named ? undefined : name}
      aria-hidden={named ? true : undefined}
      style={{ flexShrink: 0 }}
    />
  );
  if (!named) {
    return mark;
  }
  return (
    <Group component="span" gap={6} wrap="nowrap" display="inline-flex">
      {mark}
      <Text span inherit>
        {name}
      </Text>
    </Group>
  );
}
