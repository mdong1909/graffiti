import { isPaletteColor } from "@graffiti/shared/theme/color.ts";
import { Tooltip, VisuallyHidden } from "@mantine/core";
import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import { areaPath, monotonePath } from "../curve.ts";
import { valueExtent } from "../scale.ts";
import { anchorAt, labelSide, nearestPoint, SPARK_INSET, stepPoint } from "./sparkPoints.ts";
import type { SparkDomain } from "./sparkPoints.ts";

import focus from "../chartFocus.module.css";
import classes from "./Sparkline.module.css";

export type SparklineProps = {
  /** One value per point, oldest first. */
  data: ReadonlyArray<number>;
  /** A palette color, drawn at its series shade, or any CSS color (a language's own). */
  color: ChartColor | (string & {});
  /** A number of pixels, or a CSS width ("100%") for a line that fills what its row leaves. */
  width?: number | string | undefined;
  height?: number | undefined;
  /** The value at the top; the line's own peak by default. Rows in a list share one, so they compare. */
  max?: number | undefined;
  /**
   * The positions the width stands for, first to last; the points sit at 0 up to their count less
   * one. Pass `[count - span, count - 1]` for a shorter read that should end at the right of a
   * fixed span. The points' own by default.
   */
  domain?: SparkDomain | undefined;
  /**
   * Draws the line edge to edge inside `width` × `height`, for one lined up under a `TimeAxis`
   * (with `windowDomain` from `@graffiti/client/timeWindow.ts`); the room for its end dots hangs
   * outside the box instead.
   */
  flush?: boolean | undefined;
  /** What one point says: its value and when ("12 commits · Tue 9 Dec"). */
  describe: (index: number) => string;
  /** What the whole line says: "48 changes in the last 24 hours". */
  label: string;
};

/**
 * A small trend line, from zero, with no axes or grid. Hover, touch, or focus it and arrow
 * through: a crosshair and dot mark the nearest point, and a label says its value and when,
 * read out for screen readers too. It's plain SVG, so it draws with the page on the server.
 */
export function Sparkline({
  data,
  color,
  width = 160,
  height = 28,
  max: sharedMax,
  domain: span,
  flush = false,
  describe,
  label,
}: SparklineProps) {
  const [active, setActive] = useState<number | null>(null);
  const last = Math.max(0, data.length - 1);
  const domain = span ?? [0, last];
  const max = sharedMax ?? Math.max(1, valueExtent(data)[1]);
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - box.left - SPARK_INSET) / (box.width - 2 * SPARK_INSET);
    setActive(nearestPoint(fraction, domain, data.length));
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = stepPoint(event.key, active, last);
    if (next !== null) {
      event.preventDefault();
      setActive(next);
    }
  };
  const said = active === null ? "" : describe(active);
  // Flush, the box grows by the inset on every side and a negative margin pulls it back, so
  // the line itself fills the space it was given.
  const box = flush
    ? {
        width:
          typeof width === "number"
            ? width + 2 * SPARK_INSET
            : `calc(${width} + ${2 * SPARK_INSET}px)`,
        height: height + 2 * SPARK_INSET,
        margin: -SPARK_INSET,
      }
    : { width, height };
  return (
    <div
      className={`${classes.spark} ${typeof width === "string" ? classes.fill : ""} ${focus.ring}`}
      style={box}
      tabIndex={0}
      role="group"
      aria-roledescription="sparkline"
      aria-label={`${label}. Use the arrow keys to read each point.`}
      onPointerDown={pick}
      onPointerMove={pick}
      onPointerLeave={() => setActive(null)}
      onFocus={() => setActive((current) => current ?? last)}
      onBlur={() => setActive(null)}
      onKeyDown={step}
    >
      <SparklinePlot data={data} color={color} max={max} domain={domain} />
      {active !== null && (
        <SparklinePoint
          active={active}
          value={data[active] ?? 0}
          color={color}
          max={max}
          domain={domain}
          height={box.height}
          said={said}
        />
      )}
      <VisuallyHidden aria-live="polite">{said}</VisuallyHidden>
    </div>
  );
}

/** The stroke a sparkline draws in: a palette color as the charts draw it, or the CSS color given. */
function sparkStroke(color: string): string {
  return isPaletteColor(color) ? paintCss({ color }) : color;
}

/**
 * The line and the area under it, drawn in the points' own units (position across, value up)
 * and stretched to the box less its inset. A monotone curve stretched is the same curve drawn
 * through the stretched points, so it needs no measuring, and the stroke keeps its width.
 */
function SparklinePlot({
  data,
  color,
  max,
  domain,
}: {
  data: ReadonlyArray<number>;
  color: string;
  max: number;
  domain: SparkDomain;
}) {
  const stroke = sparkStroke(color);
  const top = Math.max(1, max);
  const span = Math.max(1, domain[1] - domain[0]);
  const points = data.map((value, index) => [index, top - value] as const);
  return (
    <svg
      className={classes.plot}
      viewBox={`${domain[0]} 0 ${span} ${top}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d={areaPath(points, top)} fill={stroke} fillOpacity={0.1} stroke="none" />
      <path
        d={monotonePath(points)}
        fill="none"
        stroke={stroke}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** The crosshair and dot at the active point, with the label hanging over it. */
function SparklinePoint({
  active,
  value,
  color,
  max,
  domain,
  height,
  said,
}: {
  active: number;
  value: number;
  color: string;
  max: number;
  domain: SparkDomain;
  height: number;
  said: string;
}) {
  const anchor = anchorAt(active, value, domain, max, height);
  return (
    <>
      <span className={classes.crosshair} style={{ left: anchor.left }} />
      <span className={classes.dot} style={{ ...anchor, background: sparkStroke(color) }} />
      <Tooltip label={said} opened position={labelSide(active, domain)} offset={6}>
        <span className={classes.anchor} style={anchor} />
      </Tooltip>
    </>
  );
}
