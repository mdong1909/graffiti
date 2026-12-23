import { tintText } from "@graffiti/shared/theme/color.ts";
import type { PositiveColor } from "@graffiti/shared/theme/color.ts";
import type { Icon, IconWeight } from "@phosphor-icons/react";

import { Mark } from "./Mark.tsx";

import classes from "./StatusIcon.module.css";

/**
 * A status icon's color: `StatusDot`'s `positive` (something done well, which color-blind safe
 * status colors draw in blue), yellow, and red, plus blue for something working and gray for
 * something quiet.
 */
export type StatusIconColor = "yellow" | "blue" | PositiveColor | "gray" | "red";

/** A row's mark tile (28), a sidebar entry's icon (16), or a dense strip's (12). */
export type StatusIconSize = 28 | 16 | 12;

/**
 * The orbit at each size: its ring in pixels, its stroke in the ring's 24 units, and the glyph
 * inside it. At 12px a glyph doesn't read, so the orbit is drawn alone.
 */
const ORBIT: Readonly<Record<StatusIconSize, { ring: number; stroke: number; glyph: number }>> = {
  28: { ring: 22, stroke: 2.2, glyph: 12 },
  16: { ring: 16, stroke: 2.6, glyph: 9 },
  12: { ring: 12, stroke: 3.2, glyph: 0 },
};

/** The glyph's size when it's still: a row tile's is a `Mark`'s, and a bare icon fills its size. */
const STILL_GLYPH: Readonly<Record<StatusIconSize, number>> = { 28: 16, 16: 16, 12: 12 };

/**
 * A bare icon's color: its color's readable shade in each scheme, or for gray the page's dimmed
 * text, as quiet sidebar entries are.
 */
export function statusIconColor(color: StatusIconColor): string {
  return color === "gray" ? "var(--mantine-color-dimmed)" : tintText(color);
}

/**
 * What something is doing, as an icon in a status color, with Graffiti's orbit turning around it
 * while it's `live`: an agent asking for approval, running a command, finished, or failed. At 28px
 * it's a row's `Mark`; at 16 and 12 it's a bare icon, for a sidebar entry and a dense strip. Only
 * live icons move, and under reduced motion the orbit turns slowly and evenly instead.
 *
 * For whether something is up or online, use `StatusDot`: a dot is on or off, an icon says what.
 */
export function StatusIcon({
  icon: Glyph,
  color,
  size = 16,
  live = false,
  weight = "bold",
  label,
}: {
  /** What it's doing. Leave it out only while live, for the orbit alone. */
  icon?: Icon | undefined;
  color: StatusIconColor;
  size?: StatusIconSize | undefined;
  /** Something is happening: Graffiti's orbit turns around the icon. */
  live?: boolean | undefined;
  /** `fill` when the next move is the viewer's, `bold` (hollow) when it's someone else's. */
  weight?: IconWeight | undefined;
  /** Read out instead of the icon; without it the icon is decorative. */
  label?: string | undefined;
}) {
  const body = live ? (
    <Orbit icon={Glyph} size={size} weight={weight} />
  ) : Glyph ? (
    <Glyph size={STILL_GLYPH[size]} weight={weight} />
  ) : null;

  if (size === 28) {
    return (
      <Mark color={color} label={label}>
        {body}
      </Mark>
    );
  }

  return (
    <span
      className={classes.root}
      style={{ color: statusIconColor(color) }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {body}
    </span>
  );
}

/** A faint track and a turning arc in the icon's color, around its glyph. */
function Orbit({
  icon: Glyph,
  size,
  weight,
}: {
  icon: Icon | undefined;
  size: StatusIconSize;
  weight: IconWeight;
}) {
  const { ring, stroke, glyph } = ORBIT[size];
  return (
    <span className={classes.orbit} style={{ width: ring, height: ring }} data-live>
      <svg className={classes.track} width={ring} height={ring} viewBox="0 0 24 24">
        <circle
          cx="12"
          cy="12"
          r="10.4"
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.22}
          strokeWidth={stroke}
        />
      </svg>
      <span className={classes.arc}>
        <svg width={ring} height={ring} viewBox="0 0 24 24">
          <circle
            cx="12"
            cy="12"
            r="10.4"
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="30 100"
          />
        </svg>
      </span>
      {Glyph && glyph > 0 ? <Glyph size={glyph} weight={weight} /> : null}
    </span>
  );
}
