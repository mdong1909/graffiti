import { Tooltip } from "@mantine/core";
import type { MantineColor } from "@mantine/core";

import { StatusDot } from "./StatusDot.tsx";

import classes from "./StatusDots.module.css";

/** One of several things, as its state: a worker that's running, one that needs you. */
export interface StatusDotsItem {
  color: MantineColor;
  /** The state's name, shown on hover and read out. */
  label: string;
  /** Ripples outward, for one that's live or waiting on you. */
  pulse?: boolean | undefined;
}

/**
 * The states of several things as a row of `StatusDot`s, one each, 3px apart, each naming its
 * state on hover: how many workers a project has and how they're doing, without words. Use the
 * colors and pulse the same things get elsewhere, so a worker that needs you looks the same here
 * as in the sidebar. Put a count or summary beside it in words; the dots alone are a glance.
 */
export function StatusDots({
  items,
  size = 8,
}: {
  items: ReadonlyArray<StatusDotsItem>;
  size?: number | undefined;
}) {
  return (
    <span className={classes.dots}>
      {items.map((item, index) => (
        <Tooltip key={index} label={item.label}>
          <span className={classes.dot}>
            <StatusDot color={item.color} pulse={item.pulse} size={size} label={item.label} />
          </span>
        </Tooltip>
      ))}
    </span>
  );
}
