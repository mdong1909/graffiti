import type { AccessAppearance } from "@graffiti/shared/theme/appearance.ts";
import { mergeThemeOverrides } from "@mantine/core";
import type { MantineThemeOverride } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";

import { useAppearance } from "./useAppearance.tsx";

/** How someone wants motion: `auto` follows the device's reduced-motion setting. */
type MotionSetting = AccessAppearance["motion"];

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Where `appearanceHtmlAttrs` puts the setting on `<html>`. */
const MOTION_ATTRIBUTE = "data-graffiti-motion";

function isMotionSetting(value: string | null): value is MotionSetting {
  return value === "auto" || value === "reduce" || value === "full";
}

/**
 * Whether motion is reduced: Reduce and Full decide whatever the device says, and Auto follows the
 * device. Every reduced-motion check goes through this, CSS aside (`motionSetting` in
 * `@graffiti/tooling/vite.js` makes stylesheets' queries follow the same rule).
 */
export function motionReduced(setting: MotionSetting, deviceReduces: boolean): boolean {
  return setting === "reduce" || (setting === "auto" && deviceReduces);
}

/**
 * Whether motion is reduced right now, for code outside React that checks as it starts something
 * (an animation, a scroll): the setting on `<html>`, or Auto where there's none.
 */
export function prefersReducedMotion(): boolean {
  const setting = document.documentElement.getAttribute(MOTION_ATTRIBUTE);
  return motionReduced(
    isMotionSetting(setting) ? setting : "auto",
    window.matchMedia(REDUCED_MOTION_QUERY).matches,
  );
}

/** How to scroll something into view: at once when motion is reduced, smoothly otherwise. */
export function scrollBehavior(): "auto" | "smooth" {
  return prefersReducedMotion() ? "auto" : "smooth";
}

/**
 * Whether motion is reduced, in a component, following changes to the setting or the device.
 * It takes the arguments of Mantine's `useReducedMotion`, which reads only the device and which
 * app code doesn't use: `initialValue` and `getInitialValueInEffect` say what the device answers
 * before the page has hydrated. Reduce and Full are known on the server.
 */
export function useReducedMotion(
  initialValue?: boolean,
  options?: { getInitialValueInEffect: boolean },
): boolean {
  const { appearance } = useAppearance();
  const deviceReduces = useMediaQuery(REDUCED_MOTION_QUERY, initialValue, options);
  return motionReduced(appearance.access.motion, deviceReduces);
}

/** No duration for the Mantine components that time their transitions in JavaScript. */
const STILL = { defaultProps: { transitionProps: { duration: 0 } } };
const STILL_COLLAPSE = { defaultProps: { transitionDuration: 0 } };

/**
 * The Mantine theme for a motion setting, for `MantineProvider`. Mantine's transitions read only
 * the device (`respectReducedMotion`), so Full turns that off, and Reduce gives every component
 * that times a transition in JavaScript no duration, as Mantine does under the device's setting.
 * Mantine's CSS animations follow through `motionSetting`. Auto keeps the theme as it is.
 */
export function themeForMotion(
  theme: MantineThemeOverride,
  setting: MotionSetting,
): MantineThemeOverride {
  if (setting === "full") {
    return { ...theme, respectReducedMotion: false };
  }
  if (setting === "reduce") {
    return mergeThemeOverrides(theme, {
      respectReducedMotion: true,
      components: {
        Popover: STILL,
        Combobox: STILL,
        Tooltip: STILL,
        Modal: STILL,
        Drawer: STILL,
        Dialog: STILL,
        Collapse: STILL_COLLAPSE,
        Accordion: STILL_COLLAPSE,
        SegmentedControl: STILL_COLLAPSE,
      },
    });
  }
  return theme;
}
