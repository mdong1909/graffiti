import type { CSSProperties } from "react";

import type { ToolColor } from "./theme/color.ts";
import { seriesSwatch, tint, tintText } from "./theme/color.ts";

/**
 * The custom properties `TimeStrip` and `TimeTrack` draw with, from one palette color. The fill
 * is the series shade, so a bar matches a `Sparkline` or chart in the same color drawn beside it.
 */
export function stripColorVars(
  color: ToolColor | "gray",
): CSSProperties & Record<`--strip-${string}`, string> {
  return {
    "--strip-fill": seriesSwatch(color),
    "--strip-line": tintText(color),
    "--strip-tint": tint(color, 22),
    "--strip-muted": "light-dark(var(--mantine-color-gray-5), var(--mantine-color-dark-2))",
  };
}
