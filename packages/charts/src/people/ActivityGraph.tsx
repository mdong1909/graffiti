import { listText, numberFormats } from "@graffiti/shared/format/format.js";
import { dateLabel } from "@graffiti/shared/time/time.ts";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Paper, Stack, Text } from "@mantine/core";
import { useElementSize, useMergedRef } from "@mantine/hooks";
import { useLayoutEffect, useMemo, useRef } from "react";

import { ChartLegend } from "../ChartLegend.tsx";
import { CalendarHeatmap } from "../svg/CalendarHeatmap.tsx";
import { activityHeatmap, heatmapCells } from "./activityHeatmap.ts";
import type { ActivitySource, YearActivity } from "./activityHeatmap.ts";

import classes from "./ActivityGraph.module.css";

export type { ActivitySource, YearActivity } from "./activityHeatmap.ts";

/** The calendar's height in a profile's column, held until its card is measured. */
const HEATMAP_HEIGHT = 109;

type ActivityGraphProps = {
  activity: YearActivity;
  /** The tools it can come from, in the order the legend names them. */
  sources: ReadonlyArray<ActivitySource>;
};

/**
 * Someone's year as a calendar, a column for each week, in a card. Each day is colored by the tools they
 * worked in, blended by count on a day several share, and shaded by how much they did. Pointing at a day
 * says what each tool counted. Under it are how many days had anything and the tools' names. Where a year
 * doesn't fit, it opens on the latest weeks and scrolls back.
 */
export function ActivityGraph({ activity, sources }: ActivityGraphProps) {
  const now = useNow();
  const clock = useTimeClock();
  const { fills, counts, legend, range, activeDays, weeks } = useMemo(
    () => activityHeatmap(activity, sources, clock.region),
    [activity, sources, clock.region],
  );
  const { ref: sizeRef, width } = useElementSize<HTMLDivElement>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const ref = useMergedRef(sizeRef, scrollRef);
  const summary = `Active on ${numberFormats(clock.region).count(activeDays, "day")} in the last year`;
  // A day is a `YYYY-MM-DD` key, so it's read and written in UTC to stay on its own date.
  const day = (date: string) =>
    dateLabel(Date.parse(`${date}T00:00:00Z`), now ?? 0, { ...clock, timeZone: "UTC" });

  const measured = width > 0;
  useLayoutEffect(() => {
    if (measured && scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [measured]);

  return (
    <Paper withBorder radius="lg" p="md">
      <Stack gap="xs">
        <div
          ref={ref}
          className={classes.scroll}
          style={measured ? undefined : { minHeight: HEATMAP_HEIGHT }}
        >
          {measured && (
            <CalendarHeatmap
              label={summary}
              {...heatmapCells(width, weeks)}
              {...range}
              fill={(date) => fills.get(date)}
              tooltip={(date) => `${listText(counts.get(date) ?? ["Nothing"])} on ${day(date)}`}
            />
          )}
        </div>
        <Group justify="space-between" gap="xs">
          <Text size="xs" c="dimmed">
            {summary}
          </Text>
          {legend.length > 0 && <ChartLegend items={legend} align="start" />}
        </Group>
      </Stack>
    </Paper>
  );
}
