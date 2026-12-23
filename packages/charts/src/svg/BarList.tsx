import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";

import { inkOn, paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import { valueExtent } from "../scale.ts";

import classes from "./BarList.module.css";

/** One bar: what it's called and how much it counts. */
export type BarListItem = { name: string; value: number };

/**
 * Things ranked by a count, one bar each in `color`'s fill, as long as its share of the largest,
 * with its name on the bar in the color's ink and its count beside it, so they compare by length. A short
 * bar's name runs on past its end. Pass the items in the order they should read, largest first.
 * `labels` heads the two columns ("Region", "Alerts").
 */
export function BarList({
  items,
  color,
  barHeight = 32,
  labels,
}: {
  items: ReadonlyArray<BarListItem>;
  color: ChartColor;
  /** How tall each bar is, in pixels. */
  barHeight?: number | undefined;
  labels?: { name: string; value: string } | undefined;
}) {
  const numbers = numberFormats(useTimeClock().region);
  const max = Math.max(0, valueExtent(items, (item) => item.value)[1]);
  return (
    <div className={classes.list}>
      {labels && (
        <div className={classes.labels}>
          <div>{labels.name}</div>
          <div>{labels.value}</div>
        </div>
      )}
      <div className={classes.items} role="list" aria-label={labels?.name}>
        {items.map((item, index) => {
          const share = max > 0 ? (item.value / max) * 100 : 0;
          return (
            // Names can repeat, so a row's place is its identity.
            <div key={index} className={classes.row} role="listitem">
              <div
                className={classes.bar}
                style={{
                  width: `${share}%`,
                  height: barHeight,
                  background: paintCss({ color, part: "fill" }),
                  color: paintCss(inkOn({ color, part: "fill" })),
                  padding: share === 0 ? 0 : undefined,
                }}
              >
                {item.name}
              </div>
              <div className={classes.value}>{numbers.number(item.value)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
