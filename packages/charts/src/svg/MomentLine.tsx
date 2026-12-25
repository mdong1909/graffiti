import type { ReactElement } from "react";

import type { ChartColor } from "../core/paint.ts";
import { chartVar, paintCss } from "../core/paint.ts";
import type { TimeRange } from "../core/time.tsx";

import classes from "./MomentLine.module.css";

const DOT = 3;
const NEWEST = 4.5;

/**
 * When something happened, a dot each on one line from the start of a range to its end, with the
 * newest ringed: a package's releases over a year, so a busy one, a quiet one, and one that woke up
 * yesterday look different. It says how often and how lately, never how much; for amounts over time
 * use a `Sparkline`. It's plain SVG and measures nothing, so it draws with the page on the server.
 *
 * ```tsx
 * <MomentLine at={releases} range={{ from: now - YEAR, to: now }} color="teal" label="48 releases in the last year" />
 * ```
 */
export function MomentLine({
  at,
  range: { from, to },
  color,
  label,
}: {
  /** In ms since the epoch, in any order. Those outside the range aren't drawn. */
  at: ReadonlyArray<number>;
  range: TimeRange;
  color: ChartColor;
  /** What the line says, for screen readers. */
  label: string;
}): ReactElement {
  const shown = at.filter((moment) => moment >= from && moment <= to).toSorted((a, b) => a - b);
  const paint = paintCss({ color, part: "solid" });
  return (
    <svg className={classes.line} role="img" aria-label={label}>
      <line x1="0" x2="100%" y1="50%" y2="50%" stroke={chartVar("grid")} />
      {shown.map((moment, index) => {
        const place = `${((moment - from) / Math.max(1, to - from)) * 100}%`;
        const newest = index === shown.length - 1;
        return newest ? (
          <g key={index}>
            <circle cx={place} cy="50%" r={NEWEST + 1.5} className={classes.gap} />
            <circle cx={place} cy="50%" r={NEWEST} fill={paint} />
            <circle cx={place} cy="50%" r={NEWEST + 1.5} fill="none" stroke={paint} />
          </g>
        ) : (
          <circle key={index} cx={place} cy="50%" r={DOT} fill={paint} />
        );
      })}
    </svg>
  );
}
