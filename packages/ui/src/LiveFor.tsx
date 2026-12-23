import { exactLabel, formatDuration } from "@graffiti/shared/time/time.ts";
import { Tooltip } from "@mantine/core";
import type { MantineColor } from "@mantine/core";

import { StatusDot } from "./StatusDot.tsx";
import { useNow, useTimeClock } from "./TimeProvider.tsx";

import classes from "./RelativeTime.module.css";

/**
 * Something still going on, in a list's time column: a pulsing dot in its color and how long
 * it has run in one unit ("for 42m", "for 3h"). Both units, and when it started, show on hover
 * and focus. Renders nothing until the time is known (see `TimeProvider`).
 */
export function LiveFor({
  since,
  color,
  verb = "Started",
}: {
  /** When it started, in ms since the epoch. */
  since: number;
  color: MantineColor;
  /** Said before the start time in the tooltip. */
  verb?: string | undefined;
}) {
  const now = useNow();
  const clock = useTimeClock();
  if (now === null) {
    return null;
  }
  const running = formatDuration(now - since);
  return (
    <Tooltip
      label={`${verb} ${exactLabel(since, clock)}. Active for ${running}.`}
      openDelay={300}
      events={{ hover: true, focus: true, touch: false }}
    >
      <time className={`${classes.time} ${classes.live}`} dateTime={new Date(since).toISOString()}>
        <StatusDot color={color} size={7} pulse />
        {now - since < 60_000 ? "just now" : `for ${running.split(" ")[0] ?? running}`}
      </time>
    </Tooltip>
  );
}
