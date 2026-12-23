import { ChartCard } from "@graffiti/charts/ChartCard.tsx";
import { colorByAction } from "@graffiti/charts/core/actions.ts";
import { TimeSync } from "@graffiti/charts/core/time.tsx";
import { TimeAxis } from "@graffiti/charts/core/TimeAxis.tsx";
import {
  LATENCY_HEATMAP_COLOR_BY,
  LatencyHeatmap,
} from "@graffiti/charts/latency-heatmap/LatencyHeatmap.tsx";
import type { LatencyHeatmapColorBy } from "@graffiti/charts/latency-heatmap/LatencyHeatmap.tsx";
import { Box, Stack } from "@mantine/core";
import { GaugeIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { LATENCY_BOUNDS, LATENCY_COLUMNS, MINUTE, SIX_HOURS } from "./latencyHeatmapData.ts";

function HeatmapCard({ initial = "count" }: { initial?: LatencyHeatmapColorBy }) {
  const [colorBy, setColorBy] = useState<LatencyHeatmapColorBy>(initial);
  const actions = () => [colorByAction(colorBy, LATENCY_HEATMAP_COLOR_BY, setColorBy)];
  return (
    <ChartCard title="Threads API latency" icon={GaugeIcon} color="plum" actions={actions}>
      <LatencyHeatmap
        label="Requests by latency and minute"
        columns={LATENCY_COLUMNS}
        step={MINUTE}
        bounds={LATENCY_BOUNDS}
        colorBy={colorBy}
        chartActions={actions}
      />
    </ChartCard>
  );
}

/** The latency heatmap demo, on made-up requests. */
export function LatencyHeatmapDemo() {
  return (
    <Entry
      name="LatencyHeatmap"
      from="@graffiti/charts/latency-heatmap/LatencyHeatmap.tsx"
      purpose="Every minute’s requests sorted into latency buckets on a log scale, so a second cluster of slow requests stands out where a percentile line would only drift. Hover a cell for its count, click to select its minute, use the arrow keys to move between cells, and right-click for its menu. Color by change shows what moved since an hour before."
      props={[
        [
          "card",
          "its title, and its mark: a grid in orange unless given; or a label alone, for none",
        ],
        ["columns", "one per step of time, with a count per bucket"],
        ["bounds", "bucket edges in milliseconds, from logBuckets"],
        ["colorBy", "count, or change from an hour before"],
        ["axis", "false under a shared TimeAxis"],
        ["selected", "the cell picked, with initialSelected and onSelect"],
        ["actions", "menu items for a cell, beside the chart’s own"],
      ]}
    >
      <Variant label="six hours, in a card">
        <HeatmapCard />
      </Variant>
      <Variant label="colored by change">
        <HeatmapCard initial="change" />
      </Variant>
      <Variant label="on a shared time axis">
        <TimeSync full={SIX_HOURS}>
          <Stack gap="xs">
            <Box pl={{ base: 96, sm: 132 }}>
              <TimeAxis />
            </Box>
            <LatencyHeatmap
              label="Requests by latency and minute"
              columns={LATENCY_COLUMNS}
              step={MINUTE}
              bounds={LATENCY_BOUNDS}
              axis={false}
              height={128}
            />
          </Stack>
        </TimeSync>
      </Variant>
    </Entry>
  );
}
