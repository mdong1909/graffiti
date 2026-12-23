import { avatarBadgeSize } from "@graffiti/shared/avatarBadgeSize.ts";
import { POSITIVE_COLOR } from "@graffiti/shared/theme/color.ts";
import { Indicator, Tooltip } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import type { ReactNode } from "react";

import { AvatarBadge } from "./AvatarBadge.tsx";

import classes from "./StatusDot.module.css";

export type DotState = "operational" | "degraded" | "outage";

/** Up in `positive` (teal, or blue under color-blind safe status colors), then yellow and red. */
const STATE_COLOR: Record<DotState, MantineColor> = {
  operational: POSITIVE_COLOR,
  degraded: "yellow",
  outage: "red",
};

/**
 * A small coloured dot for whether something is up, online or busy: Mantine's `Indicator`
 * on its own, which the theme already keeps a perfect circle (see `theme.css`). Use this
 * rather than drawing a dot, so every one in an app looks the same.
 */
export function StatusDot({
  state = "operational",
  color,
  size = 8,
  pulse = false,
  label,
}: {
  state?: DotState | undefined;
  /** Any Mantine color, in place of the state's. */
  color?: MantineColor | undefined;
  size?: number | undefined;
  /** Ripples outward, for something live. */
  pulse?: boolean | undefined;
  /** Read out instead of the dot; without it the dot is decorative. */
  label?: string | undefined;
}) {
  return (
    <Indicator
      inline
      position="middle-center"
      size={size}
      color={color ?? STATE_COLOR[state]}
      processing={pulse}
      zIndex={0}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
    >
      {/* Indicator positions its dot over a child; this empty box is the dot's footprint. */}
      <span style={{ display: "block", width: size, height: size }} />
    </Indicator>
  );
}

/**
 * The same dot on an avatar's lower-right corner, as an `AvatarBadge`: sized from the avatar, inside
 * its box, in a notch cut out of it, like every other corner badge. Pass the avatar's size as
 * `avatar`. `hidden` keeps the wrapper and drops the dot and notch, so the child isn't remounted
 * (and its image refetched) when the dot comes and goes.
 *
 * `tip` names what the dot means ("Online") in a tooltip on hover and focus, and to screen
 * readers, and puts the dot in the tab order. Give it only on an avatar big enough to point at,
 * and never inside a link or button, which can't hold something focusable of its own.
 */
export function StatusDotOn({
  children,
  color,
  avatar,
  size,
  hidden = false,
  tip,
}: {
  children: ReactNode;
  color: MantineColor;
  /** The child's size in pixels, which sets the dot's. */
  avatar?: number | undefined;
  /** @deprecated Pass `avatar`, the child's size, and the dot is sized from it. */
  size?: number | undefined;
  /** @deprecated Every corner badge sits in the same place now; this is ignored. */
  offset?: number | undefined;
  hidden?: boolean | undefined;
  /** What the dot means, in a tooltip on hover and focus; without it the dot is decorative. */
  tip?: string | undefined;
}) {
  // A dot given its size the old way is that size: a dot is a fifth of the avatar it's on.
  const on = avatar ?? (size ?? 8) * 5;
  const dot = <StatusDot color={color} size={avatarBadgeSize(on, "dot")} />;
  return (
    <AvatarBadge
      avatar={on}
      kind="dot"
      hidden={hidden}
      badge={
        tip ? (
          <Tooltip label={tip} openDelay={300} events={{ hover: true, focus: true, touch: false }}>
            <span className={classes.tipped} tabIndex={0} role="img" aria-label={tip}>
              {dot}
            </span>
          </Tooltip>
        ) : (
          dot
        )
      }
    >
      {children}
    </AvatarBadge>
  );
}
