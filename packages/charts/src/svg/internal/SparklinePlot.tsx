import { isPaletteColor } from "@graffiti/shared/theme/color.ts";
import type { ReactElement } from "react";

import { paintCss } from "../../core/paint.ts";
import { areaPath, monotonePath } from "../../internal/curve.ts";
import { SPARK_INSET } from "../sparkPoints.ts";
import type { SparkDomain } from "../sparkPoints.ts";

import classes from "../Sparkline.module.css";

/** A sparkline's `part` in its color: a palette color as the charts draw it, or the CSS color given. */
export function sparkPaint(color: string, part: "solid" | "line"): string {
  return isPaletteColor(color) ? paintCss({ color, part }) : color;
}

/**
 * The line and the area under it, drawn in the points' own units (position across, value up)
 * and stretched to the box less its inset. A monotone curve stretched is the same curve drawn
 * through the stretched points, so it needs no measuring, and the stroke keeps its width.
 */
export function SparklinePlot({
  data,
  color,
  max,
  domain,
  inset = SPARK_INSET,
  before,
  filling = 0,
  area = true,
}: {
  data: ReadonlyArray<number>;
  color: string;
  max: number;
  domain: SparkDomain;
  /** Room around the line inside its box, in pixels. */
  inset?: number | undefined;
  before?: ReadonlyArray<number> | undefined;
  filling?: number | undefined;
  area?: boolean | undefined;
}): ReactElement {
  const top = Math.max(1, max);
  const span = Math.max(1, domain[1] - domain[0]);
  const placed = (values: ReadonlyArray<number>) =>
    values.map((value, index) => [index, top - value] as const);
  const points = placed(data);
  const last = points.length - 1;
  const settled = Math.max(0, last - filling);
  const line = {
    fill: "none",
    stroke: sparkPaint(color, "line"),
    strokeWidth: 2,
    vectorEffect: "non-scaling-stroke",
  } as const;
  return (
    <svg
      className={classes.plot}
      viewBox={`${domain[0]} 0 ${span} ${top}`}
      preserveAspectRatio="none"
      style={{ inset, width: `calc(100% - ${2 * inset}px)`, height: `calc(100% - ${2 * inset}px)` }}
      aria-hidden
    >
      {area && (
        <path
          d={areaPath(points, top)}
          fill={sparkPaint(color, "solid")}
          fillOpacity={0.1}
          stroke="none"
        />
      )}
      {before && (
        <path
          d={monotonePath(placed(before))}
          {...line}
          stroke="var(--mantine-color-dimmed)"
          strokeWidth={1.25}
          strokeDasharray="4 3"
        />
      )}
      <path d={monotonePath(points, { to: settled })} {...line} />
      {settled < last && (
        <path d={monotonePath(points, { from: settled })} {...line} strokeDasharray="2 3" />
      )}
    </svg>
  );
}
