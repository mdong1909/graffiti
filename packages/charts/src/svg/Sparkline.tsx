import { Tooltip, VisuallyHidden } from "@mantine/core";
import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import type { ChartColor } from "../core/paint.ts";
import { valueExtent } from "../internal/scale.ts";
import { SparklinePlot, sparkPaint } from "./internal/SparklinePlot.tsx";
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
  /** The same points a period before, dashed in gray behind the line and on its scale. */
  before?: ReadonlyArray<number> | undefined;
  /** How many points at the end are still filling: the line is dotted from the one before them. */
  filling?: number | undefined;
  /** Leaves out the wash under the line, for one that runs along the edge of a tile. */
  area?: boolean | undefined;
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
  before,
  filling,
  area,
  describe,
  label,
}: SparklineProps) {
  const [active, setActive] = useState<number | null>(null);
  const last = Math.max(0, data.length - 1);
  const domain = span ?? [0, last];
  const max = sharedMax ?? Math.max(1, valueExtent([...data, ...(before ?? [])])[1]);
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
      <SparklinePlot
        data={data}
        color={color}
        max={max}
        domain={domain}
        before={before}
        filling={filling}
        area={area}
      />
      {active !== null && (
        <SparklinePoint
          active={active}
          value={data[active] ?? 0}
          color={color}
          max={max}
          domain={domain}
          height={box.height}
          said={said}
          atEdge={flush}
        />
      )}
      <VisuallyHidden aria-live="polite">{said}</VisuallyHidden>
    </div>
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
  atEdge,
}: {
  active: number;
  value: number;
  color: string;
  max: number;
  domain: SparkDomain;
  height: number;
  said: string;
  /** Whether its first and last points are on its box's own edges. */
  atEdge: boolean;
}) {
  const anchor = anchorAt(active, value, domain, max, height);
  return (
    <>
      <span className={classes.crosshair} style={{ left: anchor.left }} />
      <span className={classes.dot} style={{ ...anchor, background: sparkPaint(color, "solid") }} />
      <Tooltip
        label={said}
        opened
        position={labelSide(active, domain)}
        offset={6}
        // A tile that clips its line there would otherwise hide the label of the point at its edge.
        hideDetached={!atEdge}
      >
        <span className={classes.anchor} style={anchor} />
      </Tooltip>
    </>
  );
}
