import { tintText } from "@graffiti/shared/theme/color.ts";
import type { AsksColor, PositiveColor } from "@graffiti/shared/theme/color.ts";
import type { Icon, IconWeight } from "@phosphor-icons/react";

import { Mark } from "./Mark.tsx";

import classes from "./StatusIcon.module.css";

/**
 * A status icon's color: `StatusDot`'s `positive` (something done well, which color-blind safe
 * status colors draw in blue), orange for something about to go wrong, and red, plus `asks` for what
 * needs the viewer, blue for something working, and gray for something quiet.
 */
export type StatusIconColor = AsksColor | "orange" | "blue" | PositiveColor | "gray" | "red";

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
 * What something is doing, as an icon in a status color: an agent asking for approval, running a
 * command, finished, or failed. At 28px it's a row's `Mark`; at 16 and 12 it's a bare icon, for a
 * sidebar entry and a dense strip. It holds still, since something is nearly always working. Only the
 * one thing a page is about is `live`, with Graffiti's orbit turning around it, and at most one is on a
 * page. Under reduced motion the orbit turns slowly and evenly.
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
  /** What it's doing. Without one it's a dot, for something at work, or the orbit alone while `live`. */
  icon?: Icon | undefined;
  color: StatusIconColor;
  size?: StatusIconSize | undefined;
  /** This page is about it and it's happening now: Graffiti's orbit turns around the icon. */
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
  ) : (
    <Dot size={STILL_GLYPH[size]} />
  );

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

/** Something at work, held still: big enough to see that it runs, in a list where most things do. */
function Dot({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <circle cx="8" cy="8" r="3.75" fill="currentColor" />
    </svg>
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
