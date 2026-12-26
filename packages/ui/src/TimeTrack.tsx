import "./theme/chart-colors.css";
import { seriesPeak, spanExtent, timeFraction } from "@graffiti/client/timeWindow.ts";
import type { TimeSeries, TimeSpan } from "@graffiti/client/timeWindow.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { stripColorVars } from "@graffiti/shared/timeStripStyle.ts";
import type { CSSProperties } from "react";

import classes from "./TimeStrip.module.css";

/**
 * A window of time as a row of cells, oldest on the left: a cell for each sample of `series`
 * above zero, stronger the higher it is, and a bar for each of `spans`. Rows of them under one
 * `TimeAxis` make a timeline (what fired when, each rollout's stages). `hatched` stripes it gray,
 * for something silenced or paused. `TimeStrip` draws the same window as a sparkline.
 */
export function TimeTrack({
  from,
  to,
  series,
  spans = [],
  color = "gray",
  hatched = false,
  height = 14,
  label,
  className,
  style,
}: {
  from: number;
  to: number;
  series?: TimeSeries | null | undefined;
  spans?: ReadonlyArray<TimeSpan> | undefined;
  color?: ToolColor | "gray" | undefined;
  hatched?: boolean | undefined;
  height?: number | undefined;
  /** What it shows, read out in its place. */
  label?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  const window = { from, to };
  const peak = series ? seriesPeak(series, window) : 1;
  const cellWidth = series ? (series.step / Math.max(1, to - from)) * 100 : 0;
  return (
    <div
      className={[classes.track, hatched ? classes.hatched : null, className]
        .filter(Boolean)
        .join(" ")}
      style={{ height, ...stripColorVars(color), ...style }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {series?.values.map((value, index) => {
        const at = series.start + index * series.step;
        if (value <= 0 || at < from || at > to) {
          return null;
        }
        return (
          <span
            key={index}
            className={classes.cell}
            style={{
              left: `${timeFraction(at, from, to) * 100}%`,
              width: `calc(${cellWidth}% + 1px)`,
              opacity: hatched ? 0.8 : 0.35 + 0.65 * (value / peak),
            }}
          />
        );
      })}
      {spans.map((span, index) => {
        const extent = spanExtent(span, window);
        return extent ? (
          <span
            key={`span-${index}`}
            className={classes.cell}
            style={{ left: `${extent.left * 100}%`, width: `${extent.width * 100}%` }}
          />
        ) : null;
      })}
    </div>
  );
}
