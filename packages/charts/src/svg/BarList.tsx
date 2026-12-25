import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import type { CSSProperties } from "react";

import { inkOn, paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import { valueExtent } from "../internal/scale.ts";

import classes from "./BarList.module.css";

/** One bar: what it's called and how much it counts. */
export type BarListItem = { name: string; value: number };

interface BarShare extends CSSProperties {
  /** From 0 to 1, of the largest. */
  "--share": number;
}

/**
 * Things ranked by a count, one bar each in `color`'s fill, as long as its share of the largest,
 * with its name on the bar in the color's ink and its count right after it, so they compare by
 * length. A short bar's name runs on past its end, and its count follows the name. Pass the items
 * in the order they should read, largest first.
 */
export function BarList({
  items,
  color,
  barHeight = 32,
  label,
}: {
  items: ReadonlyArray<BarListItem>;
  color: ChartColor;
  /** How tall each bar is, in pixels. */
  barHeight?: number | undefined;
  /** What the bars are, for screen readers: "Regions". */
  label: string;
}) {
  const numbers = numberFormats(useTimeClock().region);
  const max = Math.max(0, valueExtent(items, (item) => item.value)[1]);
  const shareOf = (value: number): BarShare => ({
    "--share": max > 0 ? value / max : 0,
    height: barHeight,
    background: paintCss({ color, part: "fill" }),
  });
  return (
    <div className={classes.list} role="list" aria-label={label}>
      {items.map((item, index) => (
        // Names can repeat, so a row's place is its identity.
        <div key={index} className={classes.row} role="listitem">
          <div className={classes.named}>
            <div className={classes.bar} style={shareOf(item.value)} />
            <div
              className={classes.name}
              style={{ color: paintCss(inkOn({ color, part: "fill" })) }}
            >
              {item.name}
            </div>
          </div>
          <div className={classes.value}>{numbers.number(item.value)}</div>
        </div>
      ))}
    </div>
  );
}
