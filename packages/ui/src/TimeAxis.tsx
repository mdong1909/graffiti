import { axisTicks, relativeTick, timeFraction } from "@graffiti/client/timeWindow.ts";
import type { CSSProperties } from "react";

import classes from "./TimeAxis.module.css";

/**
 * Labels under a `TimeStrip` or a column of `TimeTrack`s: `ticks` moments evenly across the
 * window, each said as how long before its end ("24h ago", "Now") unless `format` says otherwise.
 * Give it the same `from` and `to`, and the same width, as what it labels.
 */
export function TimeAxis({
  from,
  to,
  ticks = 5,
  format = relativeTick,
  className,
  style,
}: {
  from: number;
  to: number;
  ticks?: number | undefined;
  format?: ((at: number, to: number) => string) | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  return (
    <div
      className={className ? `${classes.axis} ${className}` : classes.axis}
      style={style}
      aria-hidden
    >
      {axisTicks(from, to, ticks).map((at) => (
        <span
          key={at}
          className={classes.tick}
          style={{ left: `${timeFraction(at, from, to) * 100}%` }}
        >
          {format(at, to)}
        </span>
      ))}
    </div>
  );
}
