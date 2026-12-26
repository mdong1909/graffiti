import "./theme/chart-colors.css";
import { spanExtent } from "@graffiti/client/timeWindow.ts";
import type { TimeSpan } from "@graffiti/client/timeWindow.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { stripColorVars } from "@graffiti/shared/timeStripStyle.ts";
import type { CSSProperties } from "react";

import classes from "./TimeStrip.module.css";

/**
 * A window of time as one thin row, oldest on the left and now on the right: `spans` as a bar
 * along a groove (how long something has been going on; a span without `to` runs to the end),
 * and a dot at the end for now. `hatched` draws the spans as a gray striped band the row's full
 * height, for time something was silenced or paused. Put it under a `Sparkline` drawn over the
 * same window (`flush`, with `windowDomain`) to show a count beside how long, size it with the
 * width of its container, and put words (a duration) beside it. `TimeTrack` is the same window
 * as a row of cells, and `TimeAxis` labels it.
 */
export function TimeStrip({
  from,
  to,
  spans = [],
  color = "gray",
  hatched = false,
  height = 6,
  bar = 3,
  nowDot = true,
  label,
  className,
  style,
}: {
  /** The window's start and end, in ms. `to` is usually now. */
  from: number;
  to: number;
  spans?: ReadonlyArray<TimeSpan> | undefined;
  color?: ToolColor | "gray" | undefined;
  hatched?: boolean | undefined;
  /** The row's height in px; a hatched band fills it. */
  height?: number | undefined;
  /** The groove's and the bar's thickness in px, along the bottom. */
  bar?: number | undefined;
  /** A dot at the right end, on the bar, when there's a span. */
  nowDot?: boolean | undefined;
  /** What it shows, read out in its place: "Firing for 2h 10m". */
  label?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  const window = { from, to };
  return (
    <div
      className={[classes.strip, hatched ? classes.hatched : null, className]
        .filter(Boolean)
        .join(" ")}
      style={
        { height, "--strip-bar": `${bar}px`, ...stripColorVars(color), ...style } as CSSProperties
      }
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <div className={classes.groove} />
      {spans.map((span, index) => {
        const extent = spanExtent(span, window);
        return extent ? (
          <span
            key={index}
            className={classes.span}
            style={{ left: `${extent.left * 100}%`, width: `${extent.width * 100}%` }}
          />
        ) : null;
      })}
      {nowDot && spans.length > 0 && <span className={classes.now} />}
    </div>
  );
}
