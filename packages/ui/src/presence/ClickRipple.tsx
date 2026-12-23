import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import type { CSSProperties } from "react";

import classes from "./Presence.module.css";

/** Where a click landed and the box of what it pressed, in pixels within the same parent. */
type ClickRippleTarget = { x: number; y: number; width: number; height: number; radius?: string };

/**
 * One ripple in someone's color where they clicked, and a ring around what they pressed, for a
 * click that changes something. Mount one per click, with its own `key`, beside the
 * `RemoteCursor`; it plays once and stays invisible until removed. Under reduced motion it shows
 * and fades in place.
 */
export function ClickRipple({
  color,
  x,
  y,
  target,
}: {
  color: string;
  /** Where the click landed, in pixels from the top left of the nearest positioned ancestor. */
  x: number;
  y: number;
  /** What was pressed, for its ring; `radius` is its corner, the theme's small one by default. */
  target?: ClickRippleTarget | undefined;
}) {
  const ripple: CSSProperties = { ...accentStyle(color), left: x, top: y };
  return (
    <>
      <span className={`${ACCENT_CLASS} ${classes.ripple}`} style={ripple} aria-hidden />
      {target && (
        <span
          className={`${ACCENT_CLASS} ${classes.pressRing}`}
          style={{
            ...accentStyle(color),
            left: target.x,
            top: target.y,
            width: target.width,
            height: target.height,
            borderRadius: target.radius ?? "var(--mantine-radius-sm)",
          }}
          aria-hidden
        />
      )}
    </>
  );
}
