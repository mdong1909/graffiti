import { Group, Stack, Text } from "@mantine/core";
import { DeviceMobileIcon, MonitorIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import classes from "./ScreenshotTile.module.css";

export type ScreenshotDevice = "desktop" | "phone";
export type ScreenshotScheme = "light" | "dark";

/**
 * One screenshot of a page: the picture cropped from its top, then its device and width, with
 * its scheme as a mark at the end. Lay a set out in a `Group` aligned to the end, so phone and
 * desktop tiles share a baseline. With `href` the tile opens the full
 * picture in a new tab, and with `onOpen` too, a plain click shows it on the page instead.
 */
export function ScreenshotTile({
  src,
  device,
  scheme,
  width,
  size = "sm",
  href,
  onOpen,
}: {
  src: string;
  device: ScreenshotDevice;
  scheme: ScreenshotScheme;
  // The page's width in pixels, such as 1440.
  width: number;
  size?: "sm" | "lg" | undefined;
  href?: string | undefined;
  onOpen?: (() => void) | undefined;
}): ReactElement {
  const DeviceIcon = device === "phone" ? DeviceMobileIcon : MonitorIcon;
  const SchemeIcon = scheme === "dark" ? MoonIcon : SunIcon;
  const name = device === "phone" ? "Phone" : "Desktop";
  const schemeName = scheme === "dark" ? "Dark" : "Light";
  const body = (
    <Stack gap={6}>
      <div className={classes.frame}>
        <img
          className={classes.image}
          src={src}
          alt={`${name} at ${String(width)} pixels, ${scheme}`}
          loading="lazy"
        />
      </div>
      <Group gap={6} wrap="nowrap" className={classes.caption}>
        <DeviceIcon size={14} aria-label={name} />
        <Text size="xs">{size === "sm" ? String(width) : `${name}, ${String(width)}`}</Text>
        <SchemeIcon size={12} weight="bold" aria-label={schemeName} />
      </Group>
    </Stack>
  );

  return href === undefined ? (
    <div className={classes.tile} data-device={device} data-size={size}>
      {body}
    </div>
  ) : (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={classes.tile}
      data-device={device}
      data-size={size}
      onClick={(event) => {
        if (!onOpen || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        event.preventDefault();
        onOpen();
      }}
    >
      {body}
    </a>
  );
}
