import { priorityColor, priorityName, priorityNumeral } from "@graffiti/shared/priority.ts";
import { readableText, tint, tintText, tintTextIn } from "@graffiti/shared/theme/color.ts";

import { inkOn } from "./theme/themeColor.ts";

/**
 * How tall Inter's figures stand, as a share of its size: its cap height (0.7275), which its
 * lining numerals share, drawn at 96%. A numeral's baseline sits half this below the point it
 * centers on.
 */
const FIGURE_HEIGHT = 0.698;

/**
 * The height a shape's numeral centers on, in its 24-unit box: the middle of the octagon and the
 * diamond, and the triangle's centroid, which sits low because its point is narrow.
 */
function numeralCenter(priority: number): number {
  return priority === 2 ? 15.2 : 12;
}

/**
 * How a filled shape is painted: solid in its mark shade, or, muted, a wash of its color inside
 * an outline in that shade. The outline is 2 units, centered on points drawn 1 unit in, so both
 * reach the same edge.
 */
type ShapePaint = { fill: string; stroke: string };

/**
 * What fills a shape: its mark shade, or muted a wash of its color. P3 is brighter in light mode,
 * solid yellow (shade 5) or a stronger wash of it, since yellow's mark shade there is ochre, which
 * reads as P2's orange at a glance. The outline keeps the mark shade, so the shape still meets
 * 3:1. Dark mode's yellow is already bright.
 */
function shapeFill(color: string, mark: string, muted: boolean): string {
  if (color !== "yellow") {
    return muted ? tint(color) : mark;
  }
  return muted
    ? `light-dark(color-mix(in srgb, var(--mantine-color-yellow-5) 35%, transparent), ${tint(color)})`
    : `light-dark(var(--mantine-color-yellow-5), ${tintTextIn("yellow", "dark")})`;
}

/** Each priority's shape, in a 24-unit box, so it reads without color: stop, warning, diamond, ring. */
function shape(priority: number | null, color: string, paint: ShapePaint) {
  const filled = { ...paint, strokeWidth: 2, strokeLinejoin: "round" as const };
  switch (priority) {
    case 1:
      return <polygon points="7,2 17,2 22,7 22,17 17,22 7,22 2,17 2,7" {...filled} />;
    case 2:
      return <polygon points="12,2.5 22,21.5 2,21.5" {...filled} />;
    case 3:
      return <polygon points="12,2 22,12 12,22 2,12" {...filled} />;
    case 4:
      return <circle cx="12" cy="12" r="9.5" fill="none" stroke={color} strokeWidth="3" />;
    default:
      return (
        <circle
          cx="12"
          cy="12"
          r="9.5"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeDasharray="3 3"
        />
      );
  }
}

/**
 * A priority as a shape and a color: P1 a red octagon, P2 an orange triangle, P3 a yellow
 * diamond, P4 a gray ring, and none a dashed ring. Once it's large enough to draw its number at
 * 12px (27px for P1, P3, and P4, 28px for P2, so every one at a row's 28), it carries it: in white
 * or black on a fill, whichever reads, and in gray's readable shade inside P4's ring. Its outline is its color's mark shade (`tintText`), at 3:1 or more on every base, and
 * so is its fill, except P3's bright yellow in light mode, so P2 and P3 don't both read as orange. Muted,
 * for something silenced or resolved, it keeps its shape and color as an outline around a wash of
 * its color, so a P1 and a P3 stay apart once they're quiet. Use it wherever a P-scale shows
 * (alerts, incidents), so urgency reads the same everywhere and without color.
 */
export function PriorityMark({
  priority,
  size = 16,
  muted = false,
}: {
  priority: number | null;
  size?: number | undefined;
  /** An outline around a wash of its color, for something silenced or resolved. */
  muted?: boolean | undefined;
}) {
  const color = priorityColor(priority);
  const fill =
    color === "gray"
      ? "light-dark(var(--mantine-color-gray-6), var(--mantine-color-dark-2))"
      : tintText(color);
  const washed = muted && color !== "gray";
  const paint: ShapePaint = { fill: shapeFill(color, fill, washed), stroke: fill };
  const name = priorityName(priority);
  const label = name === null ? "No priority" : `P${priority}, ${name.toLowerCase()}`;
  const numeral = priorityNumeral(priority, size);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
      style={{ flex: "none", display: "block" }}
    >
      <title>{label}</title>
      {shape(priority, fill, paint)}
      {numeral !== null && priority !== null && (
        // Tabular figures sit in the middle of equal-width boxes, so `middle` centers the ink, not
        // a proportional "1" whose stem leans right of its box.
        <text
          x="12"
          y={numeralCenter(priority) + (numeral * FIGURE_HEIGHT) / 2}
          textAnchor="middle"
          fontSize={numeral}
          fontWeight={700}
          fill={
            color === "gray"
              ? readableText("gray")
              : washed
                ? readableText(color)
                : inkOn(paint.fill)
          }
          style={{
            fontFamily: "var(--mantine-font-family)",
            fontVariantNumeric: "tabular-nums",
            userSelect: "none",
          }}
        >
          {priority}
        </text>
      )}
    </svg>
  );
}
