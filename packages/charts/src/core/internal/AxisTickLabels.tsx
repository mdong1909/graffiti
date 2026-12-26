import "@graffiti/ui/theme/chart-colors.css";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import type { CSSProperties, ReactElement } from "react";

import { axisTicks } from "../axes.ts";
import type { ChartAxisSpec } from "../axes.ts";

/** How a label over a plot is set: small, gray, in digits of one width, placed by its `left`. */
export const AXIS_LABEL: CSSProperties = {
  position: "absolute",
  whiteSpace: "nowrap",
  fontSize: "var(--graffiti-chart-font-size)",
  color: "var(--graffiti-chart-axis)",
  fontVariantNumeric: "tabular-nums",
  userSelect: "none",
};

/** About half a character's width in a label, in pixels, to tell one that would run off an end. */
const HALF_CHARACTER = 3.25;

/**
 * An axis' tick labels for a row of its own over the plots it measures, `width` pixels wide, each
 * centered on its tick, or moved in as far as it would run off an end. Its parent is positioned.
 */
export function AxisTickLabels({
  spec,
  domain,
  width,
  gap,
  top,
}: {
  spec: ChartAxisSpec;
  domain: readonly [number, number];
  width: number;
  /** The least room between two labels' ticks, in pixels. */
  gap: number;
  top: number;
}): ReactElement {
  const clock = useTimeClock();
  const [from, to] = domain;
  return (
    <>
      {(width > 0 ? axisTicks(spec, domain, width, gap, clock) : []).map((tick) => {
        const at = ((tick.at - from) / (to - from || 1)) * width;
        const half = tick.label.length * HALF_CHARACTER;
        const left = Math.max(half, Math.min(width - half, at));
        return (
          <span
            key={tick.at}
            aria-hidden
            style={{ ...AXIS_LABEL, top, left, transform: "translateX(-50%)" }}
          >
            {tick.label}
          </span>
        );
      })}
    </>
  );
}
